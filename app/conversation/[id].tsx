import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { locale } from '@/src/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, type FlatListProps, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInputInstance, View, AppState, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Backdrop, Button, IconButton, IconTile, Muted } from '@/src/design-system/ui';
import { BUBBLE_RADIUS, type BubbleA11y, TextWithMeta } from '@/src/features/chat/MessageParts';
import { RemoteMediaBubble } from '@/src/features/chat/RemoteMediaBubble';
import { RemoteAudioBubble } from '@/src/features/chat/RemoteAudioBubble';
import { MicButton, RecordingBar, useVoiceRecorder } from '@/src/features/chat/VoiceRecorder';
import { ChatInput, focusAtEnd } from '@/src/features/chat/ChatInput';
import { ReplyBar } from '@/src/features/chat/ReplyBar';
import { ReplyQuote } from '@/src/features/chat/ReplyQuote';
import { SwipeToReply } from '@/src/features/chat/SwipeToReply';
import { canReplyNow, quoteRefused } from '@/src/features/chat/replyTarget';
import { mediaRefusal, tooBigMb } from '@/src/features/chat/mediaUpload';
import type { ReplyPreviewContext } from '@/src/features/chat/replyPreview';
import { QuickReplySuggestions } from '@/src/features/chat/QuickReplySuggestions';
import { applyQuickReply, filterQuickReplies, resolveQuickReplyVariables, slashTerm } from '@/src/features/chat/quickReplyMatch';
import { listQuickReplies } from '@/src/shared/api/quick-replies.api';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { Toast, useToast } from '@/src/design-system/Toast';
import { colors, radii, shadows, text, typography } from '@/src/design-system/tokens';
import { initialsOf } from '@/src/features/inbox/ConversationCard';
import { firstUnreadId } from '@/src/features/chat/unreadJump';
import { isNearBottom, newInboundAfter } from '@/src/features/chat/followLatest';
import { getConversation as getMockConv, getMessages as getMockMessages, quickReplies as mockQuickReplies, type Message } from '@/src/mocks/data';
import { useAuth } from '@/src/features/auth/AuthContext';
import {
  claimConversation,
  isConversationAlreadyOpenError,
  openConversationIdFromError,
  closeConversation,
  getConversation,
  getConversationMessages,
  markConversationRead,
  releaseConversation,
  retryConversationMessage,
  sendMediaMessage,
  sendTextMessage,
  type ApiReplyPreview,
} from '@/src/shared/api/conversations.api';
import { mapApiConversation, mapApiMessage } from '@/src/features/inbox/mapConversation';
import { apiMessage } from '@/src/shared/api/pos.api';
import { unreadFromLists } from '@/src/features/inbox/useTeamConversations';
import { useConversationRoom, useSocketEvents } from '@/src/shared/realtime/socket';
import * as DocumentPicker from 'expo-document-picker';
import { ActionsSheet, ConversationAction } from '@/src/features/conversation-actions/ActionsSheet';
import { BookingSheet } from '@/src/features/conversation-actions/BookingSheet';
import { PixCard } from '@/src/features/conversation-actions/PixCard';
import { LocationCard } from '@/src/features/chat/LocationCard';
import { showDialog } from '@/src/design-system/Dialog';
import { PixSheet } from '@/src/features/conversation-actions/PixSheet';
import { ChargeSheet } from '@/src/features/conversation-actions/ChargeSheet';
import { chargeMode } from '@/src/features/conversation-actions/charge';
import { listCheckoutAccounts } from '@/src/shared/api/charges.api';
import { getActiveApps } from '@/src/shared/api/attendance.api';
import { QuickRepliesSheet } from '@/src/features/conversation-actions/QuickRepliesSheet';
import { PixData, sendPixMessage } from '@/src/shared/api/conversation-actions.api';
import * as ImagePicker from 'expo-image-picker';
import { SkeletonList } from '@/src/design-system/Skeleton';
import { RequirePermission, useCan } from '@/src/features/auth/useCan';
import type { PermKey } from '@/src/features/auth/permissions';
import { ChannelChip, channelName, isMarketplaceChannel, useInboxConnections } from '@/src/features/attendance/channels';
import { DEMO_HUB_CONTEXT, getHubConversationContext, type HubConversationContext } from '@/src/shared/api/hub.api';
import { TransferSheet } from '@/src/features/attendance/TransferSheet';
import { AiSummaryButton, AiSummarySheet, ReplySuggestions, useAiEnabled } from '@/src/features/attendance/AiAssist';
import { KEYBOARD_BEHAVIOR } from '@/src/design-system/keyboard';
import { isAppCovered } from '@/src/features/security/lockEvents';

// Marketplace só recebe texto: anexo, Pix e mensagem ativa não saem pelo canal (agendar não envia nada, fica).
const HUB_ACTIONS = new Set(['booking']);

type Sheet = 'actions' | 'attach' | 'transfer' | 'quick' | 'pix' | 'charge' | 'booking' | 'summary' | 'message' | null;

export default function ConversationScreenGuarded() {
  const { t } = useTranslation(['inbox', 'common']);
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <RequirePermission need="inbox" title={t('inbox.title')}>
      {/* Outra conversa na mesma tela começa do zero: do fim, sem contagem nem posição herdadas. */}
      <ConversationScreen key={id} />
    </RequirePermission>
  );
}

type ViewableInfo = Parameters<NonNullable<FlatListProps<Message>['onViewableItemsChanged']>>[0];

function ConversationScreen() {
  const { t } = useTranslation(['inbox', 'common']);
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { mode, user } = useAuth();
  const can = useCan();
  const qc = useQueryClient();
  const [draft, setDraft] = useState('');
  // Envio de anexo em andamento: a conversa mostra "Enviando…" e o anexar fica travado, para ninguém mandar duas vezes.
  const [uploading, setUploading] = useState(false);
  // Mensagem que está sendo reenviada agora (o botão Reenviar dela vira um indicador).
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const inputRef = useRef<TextInputInstance>(null);
  const qrTerm = slashTerm(draft);
  const qrQuery = useQuery({
    queryKey: ['quick-replies', 'search', qrTerm],
    enabled: mode === 'live' && qrTerm !== null,
    queryFn: () => listQuickReplies({ search: qrTerm || undefined, limit: 10 }),
    staleTime: 10_000,
  });
  const qrItems = qrTerm === null ? [] : mode === 'live' ? qrQuery.data ?? [] : filterQuickReplies(mockQuickReplies, qrTerm);
  const [localMsgs, setLocalMsgs] = useState<Message[]>([]);
  const listRef = useRef<FlatList<Message>>(null);
  const voice = useVoiceRecorder();
  const [sheet, setSheet] = useState<Sheet>(null);
  // Responder citando uma mensagem: a escolhida (barra acima do campo), a do menu de toque longo e a linha destacada ao pular até a citada.
  const [replyTo, setReplyTo] = useState<ApiReplyPreview | null>(null);
  const [menuMsg, setMenuMsg] = useState<Message | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
  }, []);
  const { toast, show } = useToast(2200);
  const { t: ta } = useTranslation('attendance');
  const aiOn = useAiEnabled();
  const connections = useInboxConnections();
  const switchSheet = (next: Sheet) => {
    setSheet(null);
    setTimeout(() => setSheet(next), 320);
  };

  // Cobrar: link do Financeiro (com conta de checkout) ou Pix/cartão da Operax, como no site.
  const appsQ = useQuery({ queryKey: ['active-apps'], queryFn: getActiveApps, enabled: mode === 'live', staleTime: 10 * 60_000 });
  const apps = appsQ.data ?? [];
  const accountsQ = useQuery({ queryKey: ['charge', 'accounts'], queryFn: listCheckoutAccounts, enabled: mode === 'live' && apps.includes('finance') && can(['pos:sell', 'members:issue', 'finance:manage', 'finance:settings']), staleTime: 5 * 60_000 });
  const mockConv = getMockConv(id);
  const mockThread = useMemo(() => getMockMessages(id), [id]);

  const liveQuery = useQuery({
    queryKey: ['conversation', id],
    enabled: mode === 'live' && !!id,
    // Reserva se o tempo real cair.
    refetchInterval: 15_000,
    queryFn: async () => {
      const [conv, page] = await Promise.all([
        getConversation(id),
        getConversationMessages(id, 80),
      ]);
      // Só conta como lida com o app na frente (um evento em segundo plano não pode zerar o que ninguém viu).
      // Gestor olhando a conversa de outra pessoa também não conta: apagaria o aviso de não lida de quem atende.
      const deOutraPessoa = !!conv.assigned_user_id && conv.assigned_user_id !== user?.id;
      if (AppState.currentState === 'active' && !isAppCovered() && !deOutraPessoa) await markConversationRead(id).catch(() => undefined);
      return {
        conversation: mapApiConversation(conv, user?.id),
        messages: (page.messages ?? []).map((m) => mapApiMessage(m, id)),
        raw: conv,
      };
    },
  });

  // Ao vivo: mensagem nova, status (enviada/entregue/lida), posse ou encerramento desta conversa.
  useConversationRoom(id, mode === 'live');
  const onConversationEvent = (payload: unknown) => {
    const cid = (payload as { conversationId?: string; conversation_id?: string } | undefined)?.conversationId ?? (payload as { conversation_id?: string } | undefined)?.conversation_id;
    if (!cid || cid === id) {
      void liveQuery.refetch();
      void qc.invalidateQueries({ queryKey: ['hub-context', id] });
    }
  };
  useSocketEvents(
    {
      'message.received': onConversationEvent,
      'message.sent': onConversationEvent,
      'message.updated': onConversationEvent,
      'conversation.updated': onConversationEvent,
      'conversation.closed': onConversationEvent,
      'assignment.claimed': onConversationEvent,
      'assignment.released': onConversationEvent,
      // Resumo novo da IA pronto.
      'conversation.summary': onConversationEvent,
    },
    mode === 'live' && !!id,
  );

  // Telas estreitas: avatar menor e menos folga, para o nome e o status do contato terem espaço ao lado dos botões.
  const { width: screenW } = useWindowDimensions();
  const narrow = screenW < 400;

  const conversation = mode === 'live' ? liveQuery.data?.conversation : mockConv;
  const allMessages = mode === 'live' ? liveQuery.data?.messages ?? [] : [...mockThread, ...localMsgs];
  // A linha do tempo do contato junta as conversas dele (outros números e canais). Aqui vale a conversa aberta; as outras
  // aparecem só se pedir, com o selo de onde vieram, para o mesmo aviso de um canal não parecer mensagem repetida.
  const [showOthers, setShowOthers] = useState(false);
  const otherCount = allMessages.filter((m) => m.otherConversation).length;
  const thread = showOthers ? allMessages : allMessages.filter((m) => !m.otherConversation);
  // Não lidas ao abrir: a conversa aberta sozinha não traz a contagem, então vale a da lista (que o app já tem ao tocar na
  // conversa), guardada uma vez por conversa (a releitura de 15 s já viria zerada). As não lidas são as últimas mensagens:
  // chegar ao fim conta como vistas. O botão leva à primeira; depois disso vira a seta para a última mensagem.
  const [opened, setOpened] = useState<{ id: string; unread: number; seen: boolean } | null>(null);
  if (conversation && opened?.id !== id) {
    const fromList = unreadFromLists(qc, id);
    setOpened({ id, unread: fromList ?? conversation.unread ?? 0, seen: false });
  }
  const unreadAtOpen = opened?.id === id ? opened.unread : 0;
  const firstUnread = useMemo(() => firstUnreadId(thread, unreadAtOpen), [thread, unreadAtOpen]);
  // A lista diz qual é a última mensagem visível (também depois da rolagem automática, que não gera evento de rolagem).
  const [lastVisible, setLastVisible] = useState<number | null>(null);
  const [viewability] = useState(() => ({ itemVisiblePercentThreshold: 30 }));
  const [onViewable] = useState(() => ({ viewableItems }: ViewableInfo) => {
    const idx = viewableItems.reduce((max, v) => Math.max(max, v.index ?? -1), -1);
    if (idx >= 0) setLastVisible(idx);
  });
  const atEnd = lastVisible !== null && lastVisible >= thread.length - 1;
  const markSeen = () => setOpened((o) => (o && !o.seen ? { ...o, seen: true } : o));
  if (atEnd && opened && !opened.seen) setOpened({ ...opened, seen: true });
  const pendingUnread = firstUnread && opened && !opened.seen ? unreadAtOpen : 0;

  // Como no WhatsApp: perto do fim, mensagem nova (ou a lista encolher com teclado e sugestões) desce até ela; lendo as
  // antigas, a tela fica parada e o botão conta o que chegou desde que a pessoa saiu do fim.
  const nearBottom = useRef(true);
  /** Envio feito por esta pessoa, neste aparelho: a mensagem dela sempre desce, mesmo lendo as antigas. */
  const [sentHere, setSentHere] = useState(false);
  /** Enquanto a própria tela rola até o fim, a posição no meio do caminho não conta como "a pessoa subiu". */
  const autoScrollUntil = useRef(0);
  const listHeight = useRef(0);
  const [lastSeenId, setLastSeenId] = useState<string | null>(null);
  const armFollow = () => setSentHere(true);
  const lastId = thread[thread.length - 1]?.id ?? null;
  const fresh = useMemo(() => newInboundAfter(thread, lastSeenId), [thread, lastSeenId]);
  const onListScroll = (e: { nativeEvent: Parameters<typeof isNearBottom>[0] }) => {
    const near = isNearBottom(e.nativeEvent);
    if (!near && Date.now() < autoScrollUntil.current) return;
    if (near === nearBottom.current) return;
    nearBottom.current = near;
    setLastSeenId(near ? null : lastId);
  };
  const followLatest = (animated: boolean) => {
    const mine = sentHere;
    if (!nearBottom.current && !mine) return;
    if (mine) setSentHere(false);
    if (mine && !nearBottom.current) {
      nearBottom.current = true;
      setLastSeenId(null);
    }
    autoScrollUntil.current = Date.now() + 800;
    listRef.current?.scrollToEnd({ animated });
  };
  const jumpTo = () => {
    // Primeiro as não lidas de quando abriu; depois as que chegaram enquanto a pessoa lia as antigas.
    const target = pendingUnread ? firstUnread : fresh.count ? fresh.firstId : null;
    const idx = target ? thread.findIndex((m) => m.id === target) : -1;
    if (idx >= 0) {
      listRef.current?.scrollToIndex({ index: idx, viewPosition: 0.15, animated: true });
      // Continua contando o que chegar daqui em diante.
      setLastSeenId(lastId);
    } else {
      autoScrollUntil.current = Date.now() + 800;
      listRef.current?.scrollToEnd({ animated: true });
      setLastSeenId(null);
    }
    markSeen();
  };
  const jumpCount = pendingUnread + fresh.count;

  // No modo demo as ações mudam a posse só aqui; no real, a posse vem sempre do servidor.
  const [ownershipOverride, setOwnership] = useState<NonNullable<typeof conversation>['ownership'] | null>(null);
  const ownership = ownershipOverride ?? conversation?.ownership ?? 'queue';

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => show(msg, tone);

  // A citação escolhida sai da barra assim que o envio começa (senão o que for mandado no meio do caminho sai citando
  // a mesma mensagem, e o fim do envio apagaria uma escolha nova). Se o envio falhar, ela volta.
  const restoreReply = (sent: ApiReplyPreview | null) => setReplyTo((current) => current ?? sent);
  const sendMut = useMutation({
    mutationFn: async ({ text, reply }: { text: string; reply: ApiReplyPreview | null }) => sendTextMessage(id, text, reply?.id),
    onMutate: () => setReplyTo(null),
    onSuccess: () => {
      setDraft('');
      armFollow();
      qc.invalidateQueries({ queryKey: ['conversation', id] });
      showToast(t('conversation.sent'));
    },
    onError: (e, { reply }) => {
      restoreReply(reply);
      showToast(quoteRefused(e, reply?.id) ? t('reply.cannotQuote') : t('conversation.sendFailed'), 'error');
    },
  });

  // Marketplace (Hub Comercial): por qual loja a resposta sai, os pedidos da conversa e se o canal ainda deixa responder.
  const isHub = isMarketplaceChannel(conversation?.channel);
  const hubQuery = useQuery({
    queryKey: ['hub-context', id],
    enabled: mode === 'live' && isHub && !!id,
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: () => getHubConversationContext(id),
  });
  const hubContext: HubConversationContext | null = !isHub ? null : mode === 'live' ? hubQuery.data ?? null : DEMO_HUB_CONTEXT;
  const hubClosed = !!hubContext?.closed_remotely;

  if (!conversation) {
    if (liveQuery.isLoading) {
      // Carregando: os balões aparecem como esqueleto, no lugar onde a conversa vai surgir.
      return (
        <View style={styles.root}>
          <Backdrop variant="chat" />
          <SkeletonList variant="bubbles" style={{ paddingTop: insets.top + 80 }} />
        </View>
      );
    }
    return (
      <View style={styles.center}>
        <Backdrop variant="chat" />
        <Muted>{t('conversation.notFound')}</Muted>
        <Button label={t('common:actions.back')} variant="soft" compact onPress={() => router.back()} style={{ marginTop: 14 }} />
      </View>
    );
  }

  const connId = connections.idOf(conversation);
  const connection = connId ? connections.byId.get(connId) ?? null : null;
  const lastInboundId = [...thread].reverse().find((m) => m.direction === 'in')?.id ?? null;

  const statusLabel =
    ownership === 'mine'
      ? t('conversation.status.mine')
      : ownership === 'queue'
        ? t('conversation.status.queue')
        : ownership === 'other'
          ? conversation.assigneeName
            ? t('conversation.status.otherNamed', { name: conversation.assigneeName })
            : t('conversation.status.other')
          : t('conversation.status.closed');

  const runAction = async (action: 'claim' | 'release' | 'close') => {
    if (mode === 'mock') {
      if (action === 'claim') setOwnership('mine');
      if (action === 'release') setOwnership('queue');
      if (action === 'close') setOwnership('closed');
      showToast(action === 'claim' ? t('conversation.claimed') : t('conversation.updated'));
      setSheet(null);
      return;
    }
    try {
      if (action === 'claim') await claimConversation(id);
      if (action === 'release') await releaseConversation(id);
      if (action === 'close') await closeConversation(id);
      await liveQuery.refetch();
      showToast(t('conversation.updated'));
    } catch (e) {
      if (isConversationAlreadyOpenError(e)) {
        const openId = openConversationIdFromError(e);
        setSheet(null);
        // No iPhone, abrir o aviso com a folha de ações ainda na tela trava a fila de avisos: espera ela fechar.
        setTimeout(() => {
          // Caixa global: o aviso desta tela sumiria junto com ela na troca de conversa.
          if (openId) router.replace(`/conversation/${openId}`);
          void showDialog({ title: t('inbox.claimFailedTitle'), message: t(openId ? 'conversation.alreadyOpen' : 'conversation.alreadyOpenNoLink'), tone: 'warn' });
        }, 320);
        return;
      }
      showToast(t('conversation.actionFailed'), 'error');
    }
    setSheet(null);
  };

  const upload: typeof sendMediaMessage = async (...args) => {
    setUploading(true);
    try { return await sendMediaMessage(...args); } finally { setUploading(false); }
  };

  const pickAndSend = async (kind: 'image' | 'document' | 'camera') => {
    setSheet(null);
    if (uploading) return;
    if (mode === 'mock') {
      showToast(kind === 'document' ? t('conversation.demoDocument') : t('conversation.demoMedia'));
      return;
    }
    let reply: ApiReplyPreview | null = null;
    let compressing: boolean | undefined = false;
    // Só depois de escolher o arquivo: quem desiste no seletor continua respondendo.
    const takeReply = () => {
      reply = activeReply;
      setReplyTo(null);
      return reply?.id;
    };
    try {
      if (kind === 'image' || kind === 'camera') {
        if (kind === 'camera') {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            show(t('conversation.allowCamera'), 'error', 'camera-outline');
            return;
          }
        }
        const res = kind === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images', 'videos'], quality: 0.85 })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images', 'videos'],
              quality: 0.85,
            });
        if (res.canceled || !res.assets?.[0]) return;
        const asset = res.assets[0];
        const limit = tooBigMb(asset.fileSize, asset.mimeType);
        if (limit) {
          showToast(t('conversation.mediaTooBig', { limit }), 'error');
          return;
        }
        ({ compressing = false } = await upload(
          id,
          {
            uri: asset.uri,
            name: asset.fileName || `media.${asset.mimeType?.includes('video') ? 'mp4' : 'jpg'}`,
            type: asset.mimeType || 'image/jpeg',
            size: asset.fileSize,
          },
          undefined,
          takeReply(),
        ));
      } else {
        const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
        if (res.canceled || !res.assets?.[0]) return;
        const asset = res.assets[0];
        const limit = tooBigMb(asset.size, asset.mimeType);
        if (limit) {
          showToast(t('conversation.mediaTooBig', { limit }), 'error');
          return;
        }
        ({ compressing = false } = await upload(
          id,
          {
            uri: asset.uri,
            name: asset.name,
            type: asset.mimeType || 'application/octet-stream',
            size: asset.size,
          },
          undefined,
          takeReply(),
        ));
      }
      armFollow();
      await liveQuery.refetch();
      showToast(t(compressing ? 'conversation.videoCompressing' : 'conversation.mediaSent'));
    } catch (e) {
      const sent = reply as ApiReplyPreview | null;
      restoreReply(sent);
      showToast(quoteRefused(e, sent?.id) ? t('reply.cannotQuote') : (mediaRefusal(e) ?? t('conversation.mediaFailed')), 'error');
    }
  };

  // Perfil sem permissão de enviar: conversa só para leitura (o campo de mensagem nem aparece).
  const canSend = can('sendMessage');
  const hubName = isHub ? channelName(conversation.channel) : '';
  const canCompose = canSend && conversation.within24h && ownership === 'mine' && !hubClosed;
  // Responder citando uma mensagem (o "responder" do WhatsApp): só onde o campo de mensagem está liberado e o canal aceita citação.
  const replyEnabled = canReplyNow({ channel: conversation.channel, canCompose, isHub });
  // Janela fechou ou a conversa mudou de dono com a barra aberta: a resposta escolhida sai de cena.
  if (replyTo && !replyEnabled) setReplyTo(null);
  const activeReply = replyEnabled ? replyTo : null;
  const replyContext: ReplyPreviewContext = {
    contactName: conversation.contactName,
    currentUserId: user?.id,
    teamUserNamesById: conversation.assigneeId && conversation.assigneeName ? new Map([[conversation.assigneeId, conversation.assigneeName]]) : undefined,
  };
  const startReply = (m: Message) => {
    if (!m.quotable || !replyEnabled) return;
    // Vindo do menu, o teclado só abre depois de a folha fechar (no iPhone o foco pedido durante o fechamento se perde).
    const fromMenu = sheet === 'message';
    setSheet(null);
    setMenuMsg(null);
    setReplyTo(m.quotable);
    if (fromMenu) setTimeout(() => focusAtEnd(inputRef.current, draft), 320);
    else focusAtEnd(inputRef.current, draft);
  };
  const openMessageMenu = (m: Message) => {
    if (!m.quotable || !replyEnabled) return;
    setMenuMsg(m);
    setSheet('message');
  };
  /** Toque na citação: leva até a mensagem original, se ela está carregada na tela, e a destaca por um instante. */
  const jumpToMessage = (messageId: string) => {
    const idx = thread.findIndex((m) => m.id === messageId);
    if (idx < 0) {
      show(t('reply.notLoaded'), 'info');
      return;
    }
    // Quem pulou está lendo as antigas: a lista não pode voltar ao fim quando a barra, o teclado ou uma mensagem nova
    // mudarem o tamanho dela.
    autoScrollUntil.current = 0;
    nearBottom.current = false;
    setLastSeenId(lastId);
    listRef.current?.scrollToIndex({ index: idx, viewPosition: 0.35, animated: true });
    setHighlightId(messageId);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightId(null), 1600);
  };
  const composeBlock = hubClosed
    ? t('conversation.hub.closed', { channel: hubName })
    : !conversation.within24h
      ? t('conversation.blocked24h')
      : ownership !== 'mine'
        ? t('conversation.blockedClaim')
        : undefined;
  // Transferir abre a folha com atendente e/ou fila: basta poder uma das duas (fila: mandar para fila + ver filas).
  const canTransfer = can('transfer') || (can('transferQueue') && can('queuesRead'));
  const ownershipActions = { claim: can('claim'), release: can('release'), transfer: canTransfer, close: can('close') };
  const hasOwnershipAction = Object.values(ownershipActions).some(Boolean) || (!!conversation.contactId && can('contacts'));

  const sendPix = async (pix: PixData & { save?: boolean }) => {
    if (mode === 'mock') {
      appendLocal({ type: 'pix', body: t('mapper.pixKey'), pix });
      setSheet(null);
      showToast(t('conversation.pixSent'));
      return;
    }
    try {
      await sendPixMessage(id, pix);
      setSheet(null);
      armFollow();
      await liveQuery.refetch();
      showToast(t('conversation.pixSent'));
    } catch {
      showToast(t('conversation.pixFailed'), 'error');
    }
  };

  const charge = mode === 'live' ? chargeMode({ apps, can: (p) => can(p), accounts: accountsQ.data?.length ?? 0 }) : null;
  const sendChargeText = async (body: string) => {
    await sendTextMessage(id, body);
  };

  const guarded = (fn: () => void) => () => {
    if (composeBlock) {
      setSheet(null);
      show(composeBlock, 'info');
      return;
    }
    fn();
  };

  const allActions: (ConversationAction & { perm: PermKey })[] = [
    { key: 'media', label: t('conversation.action.media'), icon: 'images', tone: 'media', perm: 'sendMedia', blockedReason: composeBlock, onPress: guarded(() => void pickAndSend('image')) },
    { key: 'camera', label: t('conversation.action.camera'), icon: 'camera', tone: 'camera', perm: 'sendMedia', blockedReason: composeBlock, onPress: guarded(() => void pickAndSend('camera')) },
    { key: 'document', label: t('conversation.action.document'), icon: 'document', tone: 'document', perm: 'sendMedia', blockedReason: composeBlock, onPress: guarded(() => void pickAndSend('document')) },
    { key: 'pix', label: t('conversation.action.pix'), icon: 'diamond', tone: 'pix', perm: 'sendMessage', blockedReason: composeBlock, onPress: guarded(() => switchSheet('pix')) },
    ...(charge && can('sendMessage') ? [{ key: 'charge', label: t('conversation.action.charge'), icon: 'cash' as const, tone: 'charge' as const, perm: 'sendMessage' as PermKey, blockedReason: composeBlock, onPress: guarded(() => switchSheet('charge')) }] : []),
    { key: 'booking', label: t('conversation.action.booking'), icon: 'calendar', tone: 'booking', perm: 'bookingCreate', onPress: () => switchSheet('booking') },
    {
      key: 'template',
      label: t('conversation.action.template'),
      icon: 'document-text',
      tone: 'template',
      perm: 'templates',
      onPress: () => {
        setSheet(null);
        router.push({ pathname: '/templates', params: { conversationId: id } });
      },
    },
  ];
  const actions: ConversationAction[] = allActions.filter((a) => can(a.perm) && (!isHub || HUB_ACTIONS.has(a.key)));
  const hubKindLabel: Record<HubConversationContext['thread_kind'], string> = {
    buyer_chat: t('conversation.hub.kind.buyer_chat'),
    post_sale: t('conversation.hub.kind.post_sale'),
    product_question: t('conversation.hub.kind.product_question'),
    support_ticket: t('conversation.hub.kind.support_ticket'),
  };
  const hubOrders = hubContext?.orders ?? null;
  const hubOrderText =
    hubOrders === null
      ? null
      : hubOrders.length === 0
        ? t('conversation.hub.noOrder')
        : hubOrders.length === 1
          ? t('conversation.hub.order', { number: hubOrders[0].external_order_number ?? hubOrders[0].external_order_id })
          : t('conversation.hub.orders', { count: hubOrders.length });
  const hubDetail = hubContext ? [hubKindLabel[hubContext.thread_kind], hubOrderText].filter(Boolean).join(' · ') : null;

  const appendLocal = (m: Omit<Message, 'id' | 'conversationId' | 'direction' | 'at' | 'status'>) => {
    armFollow();
    setLocalMsgs((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        conversationId: id,
        direction: 'out',
        at: new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }),
        status: 'sent',
        ...m,
      },
    ]);
  };

  const startVoice = async () => {
    if (!canCompose) return;
    const result = await voice.start();
    if (result !== 'granted') show(t('conversation.allowMic'), 'error', 'mic-off-outline');
  };

  const sendVoice = async () => {
    const audio = await voice.stop();
    if (!audio) return;
    const reply = activeReply;
    setReplyTo(null);
    if (mode === 'mock') {
      appendLocal({ type: 'audio', body: t('conversation.audio'), audioUri: audio.uri, durationS: audio.durationS, ...(reply ? { replyTo: reply } : {}) });
      return;
    }
    try {
      await sendMediaMessage(
        id,
        {
          uri: audio.uri,
          name: Platform.OS === 'web' ? 'audio.webm' : 'audio.m4a',
          type: Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4',
        },
        undefined,
        reply?.id,
      );
      armFollow();
      await liveQuery.refetch();
    } catch (e) {
      restoreReply(reply);
      showToast(quoteRefused(e, reply?.id) ? t('reply.cannotQuote') : t('conversation.audioFailed'), 'error');
    }
  };

  // Uma mensagem. As de outro número ou canal do contato (quando mostradas) levam o selo de onde vieram.
  const renderBubble = ({ item }: { item: Message }) => {
          const out = item.direction === 'out';
          // Dá para responder a esta mensagem? Então o toque longo abre o menu (Responder); o arrastar fica no SwipeToReply.
          const quotable = replyEnabled && !!item.quotable;
          const onLongPress = quotable ? () => openMessageMenu(item) : undefined;
          // A mensagem que este balão respondeu, no alto dele.
          const quote = item.replyTo ? <ReplyQuote reply={item.replyTo} context={replyContext} onDark={out} onPress={jumpToMessage} onLongPress={onLongPress} /> : null;
          // Leitor de tela: o balão é um item só, então "Responder" e "Ir para a mensagem citada" viram ações dele.
          const citedId = item.replyTo?.id;
          const a11y: BubbleA11y | undefined = quotable
            ? {
                accessibilityActions: [{ name: 'reply', label: t('reply.action') }, ...(citedId ? [{ name: 'cited', label: t('reply.jumpAction') }] : [])],
                onAccessibilityAction: (e) => (e.nativeEvent.actionName === 'cited' && citedId ? jumpToMessage(citedId) : startReply(item)),
              }
            : undefined;
          if (item.type === 'image' || item.type === 'video' || item.type === 'document') {
            return (
              <View style={{ alignSelf: out ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
                <RemoteMediaBubble
                  kind={item.type}
                  mediaId={item.mediaId}
                  fileName={item.fileName ?? item.body}
                  caption={item.caption}
                  at={item.at}
                  mine={out}
                  status={item.status}
                  quote={quote}
                  onLongPress={onLongPress}
                  a11y={a11y}
                />
              </View>
            );
          }
          if (item.type === 'pix' && item.pix) {
            return (
              <Pressable onLongPress={onLongPress} delayLongPress={380} accessible={false} style={{ alignSelf: out ? 'flex-end' : 'flex-start' }}>
                <PixCard pix={item.pix} at={item.at} mine={out} status={item.status} a11y={a11y} />
              </Pressable>
            );
          }
          if (item.type === 'location' && item.location) {
            return (
              <View style={{ alignSelf: out ? 'flex-end' : 'flex-start' }}>
                <LocationCard location={item.location} at={item.at} mine={out} status={item.status} quote={item.replyTo ? <ReplyQuote reply={item.replyTo} context={replyContext} onDark={false} onPress={jumpToMessage} onLongPress={onLongPress} /> : null} onLongPress={onLongPress} a11y={a11y} />
              </View>
            );
          }
          if (item.type === 'audio') {
            return (
              <Pressable onLongPress={onLongPress} delayLongPress={380} accessible={false} style={{ alignSelf: out ? 'flex-end' : 'flex-start' }}>
                <RemoteAudioBubble id={item.id} localUri={item.audioUri} mediaId={item.mediaId} durationS={item.durationS} at={item.at} mine={out} status={item.status} quote={quote} onLongPress={onLongPress} a11y={a11y} />
              </Pressable>
            );
          }
          return (
            <Pressable
              onLongPress={onLongPress}
              delayLongPress={380}
              accessible={!!onLongPress}
              {...a11y}
              style={[styles.bubble, out ? styles.bubbleOut : styles.bubbleIn]}
            >
              {quote}
              <TextWithMeta at={item.at} mine={out} status={item.status} tone={out ? 'onBubbleMine' : 'onBubbleTheirs'} style={[styles.bubbleText, out && { color: '#fff' }]}>
                {item.body}
              </TextWithMeta>
            </Pressable>
          );
  };
  const retryMessage = async (item: Message) => {
    if (retryingId) return;
    setRetryingId(item.id);
    try {
      await retryConversationMessage(id, item.id);
      showToast(t('failure.retried'));
      await liveQuery.refetch();
    } catch (e) {
      showToast(apiMessage(e) ?? t('failure.retryFailed'), 'error');
    } finally {
      setRetryingId(null);
    }
  };
  // Envio que falhou: o motivo embaixo da bolha e, quando reenviar resolve, o botão Reenviar (como no site).
  const failureLine = (item: Message) => {
    if (item.deleted && !item.failure) {
      return (
        <View style={styles.failureRow}>
          <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
          <Text style={styles.deletedText}>{t('failure.deletedByTeam')}</Text>
        </View>
      );
    }
    if (!item.failure) return null;
    // Só a mensagem desta conversa (a rota de reenvio é da conversa aberta). Template não depende da janela de 24 h
    // nem de assumir a conversa (o servidor não confere, e o site oferece); mensagem comum segue o que trava o envio.
    const canRetry = item.failure.retriable && canSend && mode === 'live' && !item.otherConversation && (item.failure.template ? can('templates') && !hubClosed : !composeBlock);
    return (
      <View style={styles.failureRow} accessibilityLiveRegion="polite">
        <Ionicons name="alert-circle" size={14} color={colors.dangerText} />
        <Text style={styles.failureText}>{item.failure.label}</Text>
        {canRetry ? (
          <Pressable
            onPress={() => void retryMessage(item)}
            disabled={retryingId !== null}
            accessibilityRole="button"
            accessibilityLabel={t('failure.retry')}
            hitSlop={8}
            style={({ pressed }) => [styles.failureRetry, pressed && { opacity: 0.6 }]}
          >
            {retryingId === item.id ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="refresh" size={14} color={colors.primary} />}
            <Text style={styles.failureRetryText}>{t('failure.retry')}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  };
  // Arrastar o balão para o meio da tela responde a ele (só onde dá para responder).
  const renderBody = ({ item }: { item: Message }) => (
    <SwipeToReply direction={item.direction === 'out' ? -1 : 1} enabled={replyEnabled && !!item.quotable} onReply={() => startReply(item)} highlighted={highlightId === item.id}>
      {/* Sempre a mesma árvore: a linha de falha aparecer ou sumir (depois do Reenviar) não remonta o balão. */}
      <View style={{ gap: 4, alignItems: item.direction === 'out' ? 'flex-end' : 'flex-start' }}>
        {renderBubble({ item })}
        {failureLine(item)}
      </View>
    </SwipeToReply>
  );
  const renderMessage = ({ item }: { item: Message }) => {
    const body = renderBody({ item });
    // Linha que marca onde começam as não lidas, para quem chega por aqui saber de onde ler.
    const el = item.id === firstUnread ? (
      <View style={{ gap: 8 }}>
        <View style={styles.unreadDivider} accessibilityRole="header">
          <View style={styles.unreadLine} />
          <Text style={styles.unreadDividerText}>{t('conversation.unreadDivider', { count: unreadAtOpen })}</Text>
          <View style={styles.unreadLine} />
        </View>
        {body}
      </View>
    ) : body;
    if (!item.otherConversation) return el;
    const conn = item.otherConversation.connectionId ? connections.byId.get(item.otherConversation.connectionId) ?? null : null;
    return (
      <View style={{ gap: 4, alignItems: item.direction === 'out' ? 'flex-end' : 'flex-start' }}>
        <ChannelChip connection={conn} channel={item.otherConversation.channel} size="xs" />
        {el}
      </View>
    );
  };

  return (
    // O campo de mensagem sobe junto com o teclado do iPhone (sem esconder o texto e o enviar).
    <KeyboardAvoidingView style={styles.root} behavior={KEYBOARD_BEHAVIOR}>
      <Backdrop variant="chat" />
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }, narrow && { paddingHorizontal: 8, gap: 4 }]}>
        <IconButton icon="chevron-back" accessibilityLabel={t('common:actions.back')} onPress={() => router.back()} />
        <Pressable
          style={[styles.contactBlock, narrow && { gap: 8 }]}
          onPress={() => conversation.contactId && router.push(`/contact/${conversation.contactId}`)}
          accessibilityRole="button"
          accessibilityLabel={t('conversation.viewContact')}
        >
          <Avatar initials={initialsOf(conversation.contactName)} size={narrow ? 36 : 42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.contactName} numberOfLines={1}>{conversation.contactName}</Text>
            {/* Em tela estreita o status quebra para baixo do canal em vez de se atropelar. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 3, marginTop: 2 }}>
              {/* Vários números: por qual deles o cliente está falando (a resposta sai por ele). */}
              {isHub ? (
                <ChannelChip channel={conversation.channel} size="xs" />
              ) : connections.multi && connection ? (
                <ChannelChip connection={connection} size="xs" />
              ) : null}
              {/* O ponto e o texto andam juntos: nome de atendente comprido corta, não empurra o ponto para outra linha. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', flexShrink: 1 }}>
                <View style={[styles.statusDot, ownership === 'mine' ? { backgroundColor: colors.success } : ownership === 'queue' ? { backgroundColor: colors.warn } : null]} />
                <Muted numberOfLines={1} style={{ fontSize: 12.5, flexShrink: 1 }}>
                  {conversation.queue} · {statusLabel}
                </Muted>
              </View>
            </View>
          </View>
        </Pressable>
        {aiOn ? <AiSummaryButton onPress={() => setSheet('summary')} /> : null}
        {hasOwnershipAction ? <IconButton icon="ellipsis-horizontal" accessibilityLabel={t('conversation.moreActions')} onPress={() => setSheet('actions')} /> : null}
      </View>

      {!conversation.within24h ? (
        <View style={styles.windowBanner}>
          <Ionicons name="time-outline" size={18} color={colors.warnText} />
          <Text style={styles.windowText}>{t('conversation.windowBanner')}</Text>
          {can('templates') ? (
          <Pressable
            onPress={() => router.push({ pathname: '/templates', params: { conversationId: id } })}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.link}>{t('conversation.templatesLink')}</Text>
          </Pressable>
          ) : null}
        </View>
      ) : null}

      {isHub && hubContext ? (
        <View style={[styles.hubStrip, hubClosed && styles.hubStripClosed]} accessibilityRole="summary">
          <View style={[styles.hubIcon, hubClosed && { backgroundColor: colors.dangerSoft }]}>
            <Ionicons name={hubClosed ? 'lock-closed-outline' : 'storefront-outline'} size={17} color={hubClosed ? colors.dangerText : colors.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.hubTitle, hubClosed && { color: colors.dangerText }]} numberOfLines={hubClosed ? 3 : 1}>
              {hubClosed
                ? t('conversation.hub.closed', { channel: hubName })
                : hubContext.account_name
                  ? t('conversation.hub.replyingVia', { channel: hubName, account: hubContext.account_name })
                  : t('conversation.hub.replyingViaChannel', { channel: hubName })}
            </Text>
            {hubDetail ? (
              <Text style={styles.hubDetail} numberOfLines={1}>
                {hubDetail}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {ownership === 'queue' && ownershipActions.claim && canSend ? (
        <View style={styles.claimBanner}>
          <IconTile icon="hand-left-outline" size={38} />
          <Text style={styles.claimText}>{t('conversation.claimBanner')}</Text>
          <Button label={t('conversation.claim')} compact onPress={() => runAction('claim')} />
        </View>
      ) : null}

      <View style={styles.listWrap}>
      <FlatList
        ref={listRef}
        onContentSizeChange={() => followLatest(true)}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h !== listHeight.current) {
            listHeight.current = h;
            followLatest(false);
          }
        }}
        onScroll={onListScroll}
        scrollEventThrottle={16}
        viewabilityConfig={viewability}
        onViewableItemsChanged={onViewable}
        onScrollToIndexFailed={(info) => {
          // Item ainda não medido: chega perto pela altura média e tenta de novo.
          listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
          setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, viewPosition: 0.15, animated: true }), 120);
        }}
        data={thread}
        keyExtractor={(m) => m.id}
        ListHeaderComponent={
          otherCount > 0 ? (
            <Pressable onPress={() => setShowOthers((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: showOthers }} style={styles.othersToggle}>
              <Ionicons name={showOthers ? 'eye-off-outline' : 'git-network-outline'} size={15} color={colors.textSoft} />
              <Text style={styles.othersText}>{showOthers ? t('conversation.hideOthers') : t('conversation.showOthers', { count: otherCount })}</Text>
            </Pressable>
          ) : undefined
        }
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, gap: 8, paddingBottom: 16 }}
        renderItem={renderMessage}
      />
      {(lastVisible !== null && !atEnd) || fresh.count > 0 ? (
        <Pressable
          onPress={jumpTo}
          style={[styles.jump, jumpCount > 0 && styles.jumpUnread]}
          accessibilityRole="button"
          accessibilityLabel={jumpCount > 0 ? t('conversation.unreadJump', { count: jumpCount }) : t('conversation.jumpLatest')}
          hitSlop={8}
        >
          {jumpCount > 0 ? <Text style={styles.jumpText}>{t('conversation.unreadJump', { count: jumpCount })}</Text> : null}
          <Ionicons name="chevron-down" size={18} color={jumpCount > 0 ? '#fff' : colors.primary} />
        </Pressable>
      ) : null}
      </View>

      {qrTerm !== null && canCompose && !voice.recording ? (
        <QuickReplySuggestions
          term={qrTerm}
          items={qrItems}
          loading={qrQuery.isFetching}
          onPick={(q) => {
            const next = applyQuickReply(draft, resolveQuickReplyVariables(q.body, { name: conversation.contactName }, user?.name ?? ''));
            setDraft(next);
            focusAtEnd(inputRef.current, next);
          }}
        />
      ) : null}

      {aiOn && canCompose && qrTerm === null && !voice.recording ? (
        <ReplySuggestions
          conversationId={id}
          lastInboundId={lastInboundId}
          draft={draft}
          onUse={(text) => {
            setDraft(text);
            focusAtEnd(inputRef.current, text);
          }}
        />
      ) : null}

      {!canSend ? (
        <View style={[styles.readOnly, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Ionicons name="eye-outline" size={18} color={colors.textSoft} />
          <Text style={styles.readOnlyText}>{t('conversation.readOnly')}</Text>
        </View>
      ) : voice.recording ? (
        <>
        {activeReply ? <ReplyBar reply={activeReply} context={replyContext} onCancel={() => setReplyTo(null)} /> : null}
        <View style={[styles.composer, { paddingHorizontal: 0, paddingTop: 0 }, activeReply && styles.composerUnderReply]}>
          <RecordingBar elapsedS={voice.elapsedS} levels={voice.levels} onCancel={() => void voice.cancel()} onSend={() => void sendVoice()} bottomInset={Math.max(insets.bottom, 12)} />
        </View>
        </>
      ) : (
        <>
        {uploading ? (
          <View style={styles.uploadingBar} accessibilityLiveRegion="polite">
            <ActivityIndicator size="small" color={colors.textSoft} />
            <Text style={styles.uploadingText}>{t('conversation.uploading')}</Text>
          </View>
        ) : null}
        {activeReply ? <ReplyBar reply={activeReply} context={replyContext} onCancel={() => setReplyTo(null)} /> : null}
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }, activeReply && styles.composerUnderReply]}>
          {actions.length ? (
          <Pressable
            onPress={() => setSheet('attach')}
            disabled={uploading}
            style={styles.attachBtn}
            accessibilityRole="button"
            accessibilityLabel={uploading ? t('conversation.uploading') : isHub ? t('conversation.hub.attachA11y') : t('conversation.attachA11y')}
            accessibilityState={{ disabled: uploading, busy: uploading }}
          >
            {uploading ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="add" size={24} color={colors.primary} />}
          </Pressable>
          ) : null}
          {can('quickReplies') ? (
          <Pressable
            onPress={() => setSheet('quick')}
            style={styles.qrBtn}
            accessibilityRole="button"
            accessibilityLabel={t('conversation.quickA11y')}
          >
            <Ionicons name="flash-outline" size={20} color={colors.primary} />
          </Pressable>
          ) : null}
          <ChatInput
            inputRef={inputRef}
            value={draft}
            onChangeText={setDraft}
            placeholder={
              hubClosed
                ? t('conversation.hub.placeholderClosed')
                : !conversation.within24h
                  ? t('conversation.placeholderTemplate')
                  : ownership !== 'mine'
                    ? t('conversation.placeholderClaim')
                    : t('conversation.placeholderMessage')
            }
            editable={canCompose}
          />
          {draft.trim() || !canCompose || !can('sendMedia') || isHub ? (
            <Pressable
              onPress={() => {
                if (!draft.trim() || !canCompose) return;
                if (mode === 'mock') {
                  appendLocal({ type: 'text', body: draft.trim(), ...(activeReply ? { replyTo: activeReply } : {}) });
                  setDraft('');
                  setReplyTo(null);
                  return;
                }
                sendMut.mutate({ text: draft.trim(), reply: activeReply });
              }}
              style={[styles.send, (!canCompose || !draft.trim()) && { opacity: 0.45 }]}
              accessibilityRole="button"
              accessibilityLabel={t('common:actions.send')}
            >
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          ) : (
            <MicButton onPress={() => void startVoice()} />
          )}
        </View>
        </>
      )}

      <Toast toast={toast} />

      <BottomSheet visible={sheet === 'actions'} onClose={() => setSheet(null)} title={t('conversation.ownershipTitle')}>
        {ownershipActions.claim ? <Button label={t('conversation.claim')} onPress={() => runAction('claim')} /> : null}
        {ownershipActions.release ? <Button label={t('conversation.release')} variant="secondary" onPress={() => runAction('release')} /> : null}
        {ownershipActions.transfer ? <Button label={t('conversation.transfer')} variant="secondary" onPress={() => setSheet('transfer')} /> : null}
        {ownershipActions.close ? <Button label={t('conversation.close')} variant="danger" onPress={() => runAction('close')} /> : null}
        {conversation.contactId && can('contacts') ? (
          <Button
            label={t('conversation.viewContact')}
            variant="ghost"
            onPress={() => {
              setSheet(null);
              router.push(`/contact/${conversation.contactId}`);
            }}
          />
        ) : null}
      </BottomSheet>

      <TransferSheet
        visible={sheet === 'transfer'}
        onClose={() => setSheet(null)}
        conversationId={id}
        within24h={conversation.within24h}
        canRelease={ownershipActions.release && ownership === 'mine'}
        onRelease={() => void runAction('release')}
        onTransferred={(name, to) => {
          setSheet(null);
          if (mode === 'mock') setOwnership(to === 'agent' ? 'other' : 'queue');
          else void liveQuery.refetch();
          show(ta('transfer.done', { name }), 'success', 'swap-horizontal');
        }}
        onError={(msg) => show(msg, 'error')}
      />

      <BottomSheet visible={sheet === 'message'} onClose={() => setSheet(null)} title={t('reply.menuTitle')}>
        {menuMsg?.quotable ? <ReplyQuote reply={menuMsg.quotable} context={replyContext} flush /> : null}
        <Button label={t('reply.action')} onPress={() => menuMsg && startReply(menuMsg)} />
      </BottomSheet>

      <AiSummarySheet visible={sheet === 'summary'} onClose={() => setSheet(null)} conversationId={id} raw={liveQuery.data?.raw} onChanged={() => void liveQuery.refetch()} />

      <ActionsSheet
        visible={sheet === 'attach'}
        onClose={() => setSheet(null)}
        actions={actions}
        footnote={composeBlock ?? (isHub ? t('conversation.hub.textOnly', { channel: hubName }) : undefined)}
      />

      <QuickRepliesSheet
        visible={sheet === 'quick'}
        onClose={() => setSheet(null)}
        live={mode === 'live'}
        demoItems={mockQuickReplies}
        within24h={conversation.within24h}
        showTemplates={!isHub && can('templates')}
        onPick={(q) => {
          setSheet(null);
          const body = resolveQuickReplyVariables(q.body, { name: conversation.contactName }, user?.name ?? '');
          if (!canCompose) {
            show(composeBlock ?? t('conversation.cannotReply'), 'info');
            return;
          }
          setDraft((d) => (slashTerm(d) !== null ? applyQuickReply(d, body) : d ? `${d}\n${body}` : body));
        }}
        onTemplates={() => {
          setSheet(null);
          router.push({ pathname: '/templates', params: { conversationId: id } });
        }}
      />

      {charge ? (
        <ChargeSheet
          visible={sheet === 'charge'}
          mode={charge}
          conversationId={id}
          contactId={conversation.contactId ?? null}
          contactName={conversation.contactName}
          onClose={() => setSheet(null)}
          sendText={sendChargeText}
          onSent={() => {
            setSheet(null);
            armFollow();
            void liveQuery.refetch();
            showToast(t('charge.sent'));
          }}
        />
      ) : null}
      <PixSheet visible={sheet === 'pix'} onClose={() => setSheet(null)} live={mode === 'live'} onSend={(pix) => void sendPix(pix)} />

      <BookingSheet
        visible={sheet === 'booking'}
        onClose={() => setSheet(null)}
        live={mode === 'live'}
        contactId={conversation.contactId ?? ''}
        contactName={conversation.contactName}
        onBooked={(summary) => {
          setSheet(null);
          show(t('conversation.booked', { summary }), 'success', 'calendar-outline');
        }}
        onError={(msg) => show(msg, 'error')}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.pageBg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pageBg },
  topBar: {
    backgroundColor: colors.cardBg,
    borderBottomLeftRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 2,
    ...shadows.card,
  },
  contactBlock: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  contactName: { ...text.section, color: colors.text },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#9aa6bd' },
  othersToggle: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#eef1f6', marginBottom: 6 },
  othersText: { fontFamily: typography.fontFamilyMedium, fontSize: 12.5, color: colors.textSoft },
  windowBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: colors.warnSoft,
    borderRadius: radii.md + 2,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  windowText: { flex: 1, fontFamily: typography.fontFamilyMedium, fontSize: 13, lineHeight: 18, color: colors.warnText },
  listWrap: { flex: 1 },
  jump: {
    position: 'absolute',
    right: 16,
    bottom: 12,
    minWidth: 40,
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.cardBg,
    ...shadows.card,
  },
  jumpUnread: { backgroundColor: colors.primary, paddingHorizontal: 14 },
  jumpText: { fontFamily: typography.fontFamilySemiBold, fontSize: 13, color: '#fff' },
  unreadDivider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4 },
  unreadLine: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.primary, opacity: 0.35 },
  unreadDividerText: { fontFamily: typography.fontFamilySemiBold, fontSize: 12, color: colors.primary },
  claimBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: colors.cardBg,
    borderRadius: radii.lg,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.card,
  },
  readOnly: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingTop: 14, backgroundColor: '#fff', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  readOnlyText: { flex: 1, fontFamily: typography.fontFamilyMedium, fontSize: 13.5, lineHeight: 19, color: colors.textSoft },
  hubStrip: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: colors.cardBg,
    borderRadius: radii.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...shadows.card,
  },
  hubStripClosed: { backgroundColor: colors.dangerSoft, shadowOpacity: 0, elevation: 0 },
  hubIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primaryWash, alignItems: 'center', justifyContent: 'center' },
  hubTitle: { fontFamily: typography.fontFamilyBold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  hubDetail: { fontFamily: typography.fontFamilyMedium, fontSize: 12.5, lineHeight: 17, color: colors.textSoft, marginTop: 1 },
  claimText: { flex: 1, fontFamily: typography.fontFamilyMedium, fontSize: 13.5, lineHeight: 19, color: colors.textSoft },
  link: { color: colors.warnText, fontFamily: typography.fontFamilyBold, fontSize: 13, textDecorationLine: 'underline' },
  bubble: { maxWidth: '82%', borderRadius: BUBBLE_RADIUS, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 7 },
  bubbleIn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.cardBg,
    borderBottomLeftRadius: 8,
    ...shadows.card,
  },
  bubbleOut: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 8, ...shadows.button },
  bubbleText: { ...text.body, color: colors.text },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    backgroundColor: colors.cardBg,
    ...shadows.nav,
  },
  /** Com a barra "Respondendo a" em cima, o campo cola nela: sem canto arredondado nem sombra própria. */
  composerUnderReply: { borderTopLeftRadius: 0, borderTopRightRadius: 0, shadowOpacity: 0, elevation: 0 },
  uploadingBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.cardBg },
  uploadingText: { flexShrink: 1, color: colors.textSoft, fontSize: 13 },
  failureRow: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '82%' },
  failureText: { flexShrink: 1, color: colors.dangerText, fontSize: 12.5 },
  deletedText: { flexShrink: 1, color: colors.textMuted, fontSize: 12.5 },
  failureRetry: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28, paddingHorizontal: 6 },
  failureRetryText: { color: colors.primary, fontSize: 13, fontFamily: typography.fontFamilyBold },
  attachBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrBtn: {
    width: 36,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  send: {
    backgroundColor: colors.primary,
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.button,
  },
});
