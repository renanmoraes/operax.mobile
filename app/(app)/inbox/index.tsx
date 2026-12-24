import { useQueryClient } from '@tanstack/react-query';
import { showDialog } from '@/src/design-system/Dialog';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, EmptyState, IconButton, PressableScale, Screen, ScreenHeader, Segmented } from '@/src/design-system/ui';
import { colors, typography } from '@/src/design-system/tokens';
import { GLASS_TAB_BAR_SPACE } from '@/src/design-system/GlassTabBar';
import { ConversationCard } from '@/src/features/inbox/ConversationCard';
import { conversations as mockConversations } from '@/src/mocks/data';
import { useAuth } from '@/src/features/auth/AuthContext';
import { claimConversation, isConversationAlreadyOpenError, openConversationIdFromError } from '@/src/shared/api/conversations.api';
import { sortForHome } from '@/src/features/inbox/sortConversations';
import { useSocketEvents } from '@/src/shared/realtime/socket';
import { QueueCard } from '@/src/features/queue/QueueCard';
import { InboxFilterSheet } from '@/src/features/inbox/InboxFilterSheet';
import { activeFilterCount, applyLocalFilter, EMPTY_FILTER, tabLabel, type InboxFilter, type InboxTab } from '@/src/features/inbox/filters';
import { useInboxList, useTeamConversations, useViewCounts } from '@/src/features/inbox/useTeamConversations';
import { SkeletonList } from '@/src/design-system/Skeleton';
import { RequirePermission, useCan } from '@/src/features/auth/useCan';
import { NumberFilter, useInboxConnections } from '@/src/features/attendance/channels';
import { PresenceButton } from '@/src/features/attendance/TeamPresence';
import { useStaffBar } from '@/src/features/navigation/useStaffBar';
import { useUnreadNotifications } from '@/src/features/notifications/useUnread';

export default function InboxScreenGuarded() {
  const { t } = useTranslation('inbox');
  return (
    <RequirePermission need="inbox" title={t('inbox.title')}>
      <InboxScreen />
    </RequirePermission>
  );
}

function InboxScreen() {
  const { t } = useTranslation('inbox');
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 360;
  const { mode } = useAuth();
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const can = useCan();
  // O sino fica no topo quando Avisos não está na barra.
  const bellInBar = useStaffBar().bar.includes('notifications');
  const unread = useUnreadNotifications();
  // Empresa com vários números: filtra as conversas de um número só (o servidor filtra; no demo, aqui).
  const [numberId, setNumberId] = useState<string | null>(null);
  const { idOf, multi } = useInboxConnections();
  const filterBy = multi ? numberId : null;
  const qc = useQueryClient();
  const live = mode === 'live';
  const seesTeam = can('inboxTeam');
  // Quem só acompanha (vê tudo e não assume) já abre na equipe: em Minhas não teria nada.
  const [picked, setTab] = useState<InboxTab>(() => (seesTeam && !can('claim') ? 'team' : 'mine'));
  const tab: InboxTab = picked === 'team' && !seesTeam ? 'mine' : picked;
  const [filter, setFilter] = useState<InboxFilter>(EMPTY_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const filters = activeFilterCount(filter, tab);
  const team = useTeamConversations(filter, filterBy, seesTeam && tab === 'team');
  // Números das abas, os mesmos do site e sem os filtros passageiros.
  const countsMine = useViewCounts('mine', filterBy, true);
  const countsAll = useViewCounts('all', filterBy, seesTeam);
  const teamCount = countsAll?.attendance.conversations ?? null;

  // Minhas e Fila: a mesma consulta do site, em páginas e com o filtro de fila e de não lidas no servidor. Só a aba
  // aberta fica ligada: as duas consultas são pesadas no servidor.
  const mineList = useInboxList('mine', filter, filterBy, seesTeam, tab === 'mine');
  const queueList = useInboxList('queue', filter, filterBy, seesTeam, tab === 'queue');
  const query = tab === 'queue' ? queueList : mineList;

  // Ao vivo: chegou mensagem, alguém assumiu/liberou/encerrou → a lista muda na hora. Os eventos de todos chegam em
  // rajada: o primeiro relê na hora e os seguintes viram uma releitura só, 2 s depois. Os números se atualizam a cada minuto.
  const listTimer = useRef<{ timer: ReturnType<typeof setTimeout> | null; again: boolean }>({ timer: null, again: false });
  useEffect(() => () => { if (listTimer.current.timer) clearTimeout(listTimer.current.timer); }, []);
  const reload = () => {
    void qc.invalidateQueries({ queryKey: ['inbox-list'] }, { cancelRefetch: false });
    if (seesTeam) void qc.invalidateQueries({ queryKey: ['inbox-team'] }, { cancelRefetch: false });
  };
  const refresh = () => {
    const t = listTimer.current;
    if (t.timer) { t.again = true; return; }
    reload();
    t.timer = setTimeout(function tick() {
      if (t.again) { t.again = false; reload(); t.timer = setTimeout(tick, 2000); } else t.timer = null;
    }, 2000);
  };
  useSocketEvents(
    {
      'conversation.new': refresh,
      'conversation.updated': refresh,
      'conversation.closed': refresh,
      'message.received': refresh,
      'message.sent': refresh,
      'assignment.claimed': refresh,
      'assignment.released': refresh,
    },
    mode === 'live',
  );

  const { active, queue, demoTeam } = useMemo(() => {
    // Ao vivo a ordem vem do servidor, página a página: reordenar aqui embaralharia a lista ao carregar mais.
    if (live) return { active: mineList.items, queue: queueList.items, demoTeam: [] };
    const all = mockConversations.filter((c) => !filterBy || idOf(c) === filterBy);
    return {
      active: sortForHome(applyLocalFilter(all.filter((c) => c.ownership === 'mine').map((c) => ({ ...c, queueId: c.queue })), filter)),
      queue: applyLocalFilter(all.filter((c) => c.ownership === 'queue').map((c) => ({ ...c, queueId: c.queue })), filter),
      demoTeam: all.filter((c) => c.ownership === 'mine' || c.ownership === 'other').map((c) => ({ ...c, queueId: c.queue })),
    };
  }, [live, mineList.items, queueList.items, filterBy, idOf, filter]);

  const items =
    tab === 'team'
      ? live
        ? team.items
        : applyLocalFilter(demoTeam, filter).filter((c) => !filter.agent || c.assigneeId === filter.agent.id)
      : tab === 'queue'
        ? queue
        : active;
  const source = tab === 'team' ? team : query;
  const failed = live && source.isError && items.length === 0;

  const tabs = [
    { key: 'mine', label: tabLabel(t('tabs.mine'), live ? (countsMine?.attendance.conversations ?? null) : active.length) },
    { key: 'queue', label: tabLabel(t('tabs.queue'), live ? ((seesTeam ? countsAll : countsMine)?.pending.conversations ?? null) : queue.length) },
    ...(seesTeam ? [{ key: 'team', label: tabLabel(t('tabs.team'), live ? teamCount : demoTeam.length) }] : []),
  ];
  const chips = [
    filter.agent && tab === 'team' ? { key: 'agent', label: filter.agent.name, off: { agent: null } } : null,
    filter.queue ? { key: 'queue', label: filter.queue.name, off: { queue: null } } : null,
    filter.unread ? { key: 'unread', label: t('filter.unread'), off: { unread: false } } : null,
  ].filter((c) => c !== null);

  const handleClaim = async (id: string) => {
    setClaimingId(id);
    try {
      if (mode === 'live') {
        await claimConversation(id);
      }
      router.push(`/conversation/${id}`);
      // Depois de abrir a conversa: a releitura das listas não segura a pessoa no cartão.
      // Os números das abas são pesados no servidor: relidos por evento só quando a própria pessoa assume.
      if (mode === 'live') { refresh(); void qc.invalidateQueries({ queryKey: ['inbox-team-count'] }); }
    } catch (e) {
      // Cliente já atendido em outra conversa: leva até ela em vez de só recusar.
      const openId = openConversationIdFromError(e);
      if (openId) {
        router.push(`/conversation/${openId}`);
        void showDialog({ title: t('inbox.claimFailedTitle'), message: t('inbox.alreadyOpen'), tone: 'warn' });
        void queueList.refetch();
        return;
      }
      // Continua na Fila; explica o motivo (outra pessoa assumiu, sem conexão…).
      const status = (e as { response?: { status?: number; data?: { message?: unknown } } })?.response;
      const msg = isConversationAlreadyOpenError(e) ? t('conversation.alreadyOpenNoLink')
        : typeof status?.data?.message === 'string' && (status?.status ?? 500) < 500 ? status.data.message : t('inbox.claimFailed');
      void showDialog({ title: t('inbox.claimFailedTitle'), message: msg, tone: 'warn' });
      void queueList.refetch();
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        safe
        title={t('inbox.title')}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {!bellInBar ? (
              <IconButton icon="notifications-outline" badge={unread > 0} accessibilityLabel={unread > 0 ? t('inbox.bellUnread', { count: unread }) : t('inbox.bell')} onPress={() => router.push('/(app)/notifications')} />
            ) : null}
            {can('teamPresence') ? <PresenceButton onPick={seesTeam ? (m) => { setFilter({ ...EMPTY_FILTER, agent: { id: m.id, name: m.name } }); setTab('team'); } : undefined} /> : <Badge label={mode === 'live' ? (source.isFetching ? t('inbox.updating') : t('inbox.online')) : t('inbox.demo')} tone={mode === 'live' ? 'success' : 'primary'} />}
          </View>
        }
      />
      <NumberFilter value={numberId} onChange={setNumberId} />
      <View style={[styles.bar, narrow && { gap: 6, paddingHorizontal: 14 }]}>
        <Segmented value={tab} onChange={(k) => setTab(k as InboxTab)} options={tabs} style={{ flex: 1 }} />
        <IconButton
          icon="options-outline"
          tone={filters > 0 ? 'soft' : 'light'}
          size={narrow ? 44 : 50}
          badge={filters > 0}
          accessibilityLabel={filters > 0 ? t('filter.openActive', { count: filters }) : t('filter.open')}
          onPress={() => setFilterOpen(true)}
        />
      </View>
      {chips.length > 0 ? (
        <View style={styles.chips}>
          {chips.map((c) => (
            <PressableScale
              key={c.key}
              onPress={() => setFilter((f) => ({ ...f, ...c.off }))}
              accessibilityRole="button"
              accessibilityLabel={t('filter.remove', { name: c.label })}
              hitSlop={6}
              style={styles.chip}
            >
              <Text style={styles.chipText} numberOfLines={1}>{c.label}</Text>
              <Ionicons name="close" size={14} color={colors.primaryDeep} />
            </PressableScale>
          ))}
        </View>
      ) : null}

      {live && source.isLoading ? (
        <SkeletonList variant="conversation" count={4} style={{ paddingHorizontal: 20, paddingTop: 12 }} />
      ) : (
        <FlatList
          // Cada aba começa do topo.
          key={tab}
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: GLASS_TAB_BAR_SPACE + insets.bottom, gap: 10 }}
          refreshControl={
            live ? (
              <RefreshControl refreshing={source.isRefetching && !source.isFetchingNextPage} onRefresh={() => void source.refetch()} />
            ) : undefined
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (live && source.hasNextPage && !source.isFetching) void source.fetchNextPage();
          }}
          ListFooterComponent={source.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} /> : undefined}
          ListEmptyComponent={
            failed ? (
              <EmptyState icon="cloud-offline-outline" title={t('filter.loadFailed')} subtitle={t('filter.loadFailedSub')} actionLabel={t('filter.retry')} onAction={() => void source.refetch()} />
            ) : filters > 0 ? (
              <EmptyState icon="options-outline" title={t('filter.none')} actionLabel={t('filter.clear')} onAction={() => setFilter(EMPTY_FILTER)} />
            ) : tab === 'team' ? (
              <EmptyState icon="people-outline" title={t('filter.teamEmpty')} subtitle={t('filter.teamEmptySub')} />
            ) : tab === 'queue' ? (
              <EmptyState icon="checkmark-done-outline" title={t('queue.emptyTitle')} subtitle={t('queue.emptySub')} />
            ) : (
              <EmptyState title={t('inbox.emptyTitle')} subtitle={t('inbox.emptySub')} actionLabel={t('inbox.viewQueue')} onAction={() => setTab('queue')} />
            )
          }
          renderItem={({ item }) => {
            const openConversation = () => router.push(`/conversation/${item.id}`);
            return tab === 'queue' ? (
              <QueueCard item={item} claiming={claimingId === item.id} onClaim={can('claim') ? () => void handleClaim(item.id) : undefined} onOpen={openConversation} />
            ) : (
              <ConversationCard item={item} showAssignee={tab === 'team'} onPress={openConversation} />
            );
          }}
        />
      )}

      <InboxFilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)} tab={tab} value={filter} onChange={setFilter} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.primaryWash, maxWidth: 220 },
  chipText: { flexShrink: 1, fontFamily: typography.fontFamilySemiBold, fontSize: 13, color: colors.primaryDeep },
});
