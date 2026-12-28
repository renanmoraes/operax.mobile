import { isMarketplaceChannel } from '@/src/features/attendance/channels';
import i18n, { locale } from '@/src/i18n';
import type { ApiConversation, ApiMessage } from '@/src/shared/api/conversations.api';
import type { Conversation, Message } from '@/src/mocks/data';
import { quotableFrom } from '@/src/features/chat/replyTarget';
import { locationFrom } from '@/src/features/chat/location';
import { sendFailure } from '@/src/features/chat/sendFailure';

function formatTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
}

export function mapApiConversation(c: ApiConversation, currentUserId?: string): Conversation {
  const assigned = c.assigned_user_id;
  const closed = c.status === 'closed' || c.status === 'expired';
  const inQueue = !assigned && !closed;
  const mine = !!currentUserId && assigned === currentUserId;
  // Marketplace não tem janela de 24 h: responde enquanto o canal mantiver a conversa aberta.
  const within24h = isMarketplaceChannel(c.channel)
    ? true
    : c.service_window_expires_at
      ? new Date(c.service_window_expires_at).getTime() > Date.now()
      : true;

  return {
    id: c.id,
    contactName: c.contact?.name || c.contact?.phone_e164 || i18n.t('inbox:mapper.contact'),
    contactId: c.contact?.id || c.contact_id || '',
    lastMessage: c.last_message_preview || c.preview || '—',
    updatedAt: formatTime(c.last_customer_message_at) || '—',
    unread: c.unread_count ?? 0,
    queue: c.current_queue_name || i18n.t('inbox:mapper.queue'),
    queueId: c.current_queue_id ?? null,
    assigneeId: assigned ?? null,
    assigneeName: c.assigned_user_name ?? null,
    channel: (c.channel as Conversation['channel']) || 'whatsapp',
    segment: closed ? 'history' : mine ? 'active' : inQueue ? 'queue' : 'active',
    ownership: closed ? 'closed' : mine ? 'mine' : inQueue ? 'queue' : 'other',
    within24h,
    connectionId: c.connection_id ?? c.outbound_connection_id ?? null,
  };
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Id da mídia no servidor a partir de `media_url` (`/api/media/:id/...` ou só o id); link externo não tem id. */
export function mediaIdFrom(m: Pick<ApiMessage, 'media_id' | 'media_url'>): string | undefined {
  if (m.media_id) return m.media_id;
  const url = m.media_url ?? '';
  if (!url || /^https?:\/\//i.test(url)) return undefined;
  return url.match(UUID)?.[0];
}

// Sem entrada aqui o balão desenha os dois tiques: o que falhou ou ainda não saiu precisa aparecer como tal.
const STATUS: Record<string, Message['status']> = { pending: 'sending', queued: 'sending', accepted: 'sent', sent: 'sent', delivered: 'delivered', read: 'read', played: 'read', failed: 'failed', cancelled: 'failed' };

export function mapApiMessage(m: ApiMessage, conversationId: string): Message {
  const withOther = (msg: Message): Message =>
    m.conversation_id && m.conversation_id !== conversationId ? { ...msg, otherConversation: { channel: m.source_channel ?? null, connectionId: m.source_connection_id ?? null } } : msg;
  const quotable = quotableFrom(m, conversationId);
  const base: Message = {
    ...mapApiMessageBase(m, conversationId),
    // Citação que esta mensagem carrega (o "responder" do WhatsApp) e como ela aparece se alguém a citar.
    ...(m.reply_to ? { replyTo: m.reply_to } : {}),
    ...(quotable ? { quotable } : {}),
  };
  // Mensagem da equipe que não saiu: a bolha diz o motivo e oferece Reenviar quando reenviar resolve.
  if (base.direction === 'out') {
    const template = m.message_type === 'template' || !!m.template_name;
    if (m.status === 'cancelled') {
      // Cancelar o envio também apaga a mensagem: para quem não é gestor ela chega como "apagada". Diz que foi
      // cancelada, como o site, e nunca oferece Reenviar.
      if (m.message_type === 'deleted') base.body = String(i18n.t('inbox:failure.cancelled'));
      else base.failure = { label: String(i18n.t('inbox:failure.cancelled')), retriable: false, template };
      return withOther(base);
    }
    if (m.status === 'failed' && !m.deleted_at) {
      const failure = sendFailure(m.payload_json);
      // Modelo de autenticação não guarda o código (só um marcador): o servidor não reenvia.
      const components = (m.payload_json as { components?: Array<{ type?: string }> } | null | undefined)?.components;
      const omitted = Array.isArray(components) && components.some((c) => c?.type === 'omitido');
      base.failure = { ...failure, retriable: failure.retriable && !omitted, template };
    }
  }
  // Gestor recebe a mensagem excluída com o conteúdo: o balão avisa que ela foi excluída.
  if (m.deleted_at && m.message_type !== 'deleted') base.deleted = true;
  return withOther(base);
}

function mapApiMessageBase(m: ApiMessage, conversationId: string): Message {
  const inbound = m.direction === 'inbound' || m.direction === 'in';
  const rawType = (m.message_type || m.type || 'text').toLowerCase();
  const type = (rawType === 'sticker' ? 'image' : rawType) as Message['type'];
  const text = m.body_text ?? m.body ?? null;
  const caption = m.caption ?? (typeof m.payload_json?.caption === 'string' ? m.payload_json.caption : null);
  const pix = (m.message_type === 'pix' || m.type === 'pix') && m.payload_json?.pix ? (m.payload_json.pix as Message['pix']) : undefined;
  if (pix) {
    return { id: m.id, conversationId, direction: inbound ? 'in' : 'out', type: 'pix', body: text || i18n.t('inbox:mapper.pixKey'), at: formatTime(m.created_at), status: STATUS[m.status ?? ''], pix };
  }
  const location = rawType === 'location' ? locationFrom(m) : undefined;
  if (location) {
    return { id: m.id, conversationId, direction: inbound ? 'in' : 'out', type: 'location', body: location.name || location.address || i18n.t('inbox:location.title'), at: formatTime(m.created_at), status: STATUS[m.status ?? ''], location };
  }
  return {
    id: m.id,
    conversationId,
    direction: inbound ? 'in' : 'out',
    type: ['image', 'audio', 'video', 'document'].includes(type) ? type : 'text',
    // Template sem texto salvo mostra o nome; botão/lista mostram o rótulo que veio em body_text.
    // Nenhum balão fica vazio: apagada, localização sem coordenada e tipo sem texto dizem o que são.
    body: text || caption || (m.template_name ? i18n.t('inbox:mapper.template', { name: m.template_name }) : m.media_url || m.media_id ? `[${type}]` : rawType === 'deleted' ? i18n.t('inbox:mapper.deleted') : rawType === 'location' ? i18n.t('inbox:location.title') : ['image', 'audio', 'video', 'document'].includes(type) ? '' : i18n.t('inbox:mapper.noText')),
    at: formatTime(m.created_at),
    status: STATUS[m.status ?? ''],
    caption: type !== 'text' && caption ? caption : undefined,
    fileName: typeof m.payload_json?.filename === 'string' ? m.payload_json.filename : undefined,
    mediaId: mediaIdFrom(m),
  };
}
