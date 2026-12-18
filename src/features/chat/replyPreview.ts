import type { ApiReplyPreview } from '@/src/shared/api/conversations.api';
import { mediaIdFrom } from '@/src/features/inbox/mapConversation';

/**
 * Citação do "responder" do WhatsApp dentro do balão e na barra "Respondendo a". O servidor manda o que a tela
 * precisa (`reply_to` na linha do tempo); aqui vira autor, tipo e a linha de texto que aparece.
 */

export type ReplyPreviewKind =
  | 'text'
  | 'image'
  | 'audio'
  | 'video'
  | 'sticker'
  | 'document'
  | 'location'
  | 'contact'
  | 'deleted'
  | 'unavailable';

export type ReplyPreviewView = {
  kind: ReplyPreviewKind;
  /** Quem escreveu a mensagem citada. */
  author: string;
  /** `contact` pinta a barra com a cor da marca; `team` usa um tom neutro. */
  authorTone: 'contact' | 'team';
  /** Linha abaixo do autor: legenda, texto ou o nome do tipo ("Foto", "Áudio"…). */
  line: string;
  /** Tem legenda ou texto de verdade, e não só o nome do tipo. */
  hasText: boolean;
  /** Id da mídia da miniatura (só imagem e figurinha); o link assinado é buscado ao desenhar. */
  thumbnailMediaId: string | null;
};

export type ReplyPreviewContext = {
  contactName: string;
  currentUserId?: string | null;
  /** Nomes de quem da equipe se conhece pelo id (ex.: o atendente da conversa). */
  teamUserNamesById?: ReadonlyMap<string, string>;
};

/** `t` do `useTranslation('inbox')`; recebido de fora para a função ficar pura e testável. */
export type Translate = (key: string, options?: Record<string, unknown>) => string;

function kindOf(reply: ApiReplyPreview): ReplyPreviewKind {
  if (reply.unavailable || !reply.id) return 'unavailable';
  if (reply.deleted && reply.message_type === 'deleted') return 'deleted';
  const type = (reply.message_type ?? '').toLowerCase();
  const mime = (reply.media_mime ?? '').toLowerCase();
  if (type === 'sticker') return 'sticker';
  if (type === 'image') return 'image';
  if (type === 'audio') return 'audio';
  if (type === 'video') return 'video';
  if (type === 'document') return 'document';
  if (type === 'location') return 'location';
  if (type === 'contacts' || type === 'contact') return 'contact';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  return 'text';
}

function authorOf(reply: ApiReplyPreview, ctx: ReplyPreviewContext, t: Translate): Pick<ReplyPreviewView, 'author' | 'authorTone'> {
  if (reply.direction !== 'outbound') return { author: ctx.contactName || t('reply.contact'), authorTone: 'contact' };
  const userId = reply.sent_by_user_id;
  if (userId && userId === ctx.currentUserId) return { author: t('reply.you'), authorTone: 'team' };
  return { author: (userId && ctx.teamUserNamesById?.get(userId)) || t('reply.team'), authorTone: 'team' };
}

export function describeReplyPreview(reply: ApiReplyPreview, ctx: ReplyPreviewContext, t: Translate): ReplyPreviewView {
  const kind = kindOf(reply);
  if (kind === 'unavailable') {
    return { kind, author: t('reply.quoted'), authorTone: 'team', line: t('reply.notInHistory'), hasText: false, thumbnailMediaId: null };
  }
  const { author, authorTone } = authorOf(reply, ctx, t);
  if (kind === 'deleted') {
    return { kind, author, authorTone, line: t('reply.deleted'), hasText: false, thumbnailMediaId: null };
  }
  const text = (reply.text ?? '').replace(/\s+/g, ' ').trim();
  const filename = (reply.filename ?? '').trim();
  // Documento mostra o nome do arquivo; os demais, a legenda ou o nome do tipo.
  const written = kind === 'document' ? filename || text : text;
  const line = written || (kind === 'text' ? t('reply.message') : t(`reply.kind.${kind}`));
  return {
    kind,
    author,
    authorTone,
    line,
    hasText: !!written,
    thumbnailMediaId: reply.media_url ? (mediaIdFrom({ media_url: reply.media_url }) ?? null) : null,
  };
}
