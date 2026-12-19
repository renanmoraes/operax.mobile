import type { ApiMessage, ApiReplyPreview } from '@/src/shared/api/conversations.api';

/**
 * Responder citando uma mensagem (o "responder" do WhatsApp). Mesmas regras do Inbox do site:
 * só dá para citar o que já passou pelo WhatsApp (tem o id da Meta, que é o que o servidor manda como citação),
 * é desta conversa e não foi apagado.
 */

const NOT_DELIVERED = new Set(['pending', 'failed', 'cancelled']);

function hasThumbnail(m: Pick<ApiMessage, 'message_type' | 'type' | 'media_mime'>): boolean {
  const type = (m.message_type ?? m.type ?? '').toLowerCase();
  return type === 'image' || type === 'sticker' || (m.media_mime ?? '').toLowerCase().startsWith('image/');
}

/**
 * Esta mensagem pode ser citada? Devolve como ela aparece na citação (mesmo formato do `reply_to` da API) ou
 * `undefined` quando não dá. Aqui só vale o que é da própria mensagem; se a pessoa pode responder agora
 * (conversa dela, janela aberta, WhatsApp) é decidido na tela, por {@link canReplyNow}.
 */
export function quotableFrom(m: ApiMessage, conversationId: string): ApiReplyPreview | undefined {
  if (!m.id || m.id.startsWith('optimistic-') || m.id.startsWith('local-')) return undefined;
  // A linha do tempo do contato traz mensagens de outras conversas; a citação só vale dentro da conversa aberta.
  if (m.conversation_id && m.conversation_id !== conversationId) return undefined;
  if (m.deleted_at || m.payload_json?.deleted_placeholder) return undefined;
  if (!m.external_message_id) return undefined;
  const type = (m.message_type ?? m.type ?? '').toLowerCase();
  if (type === 'reaction' || type === 'deleted') return undefined;
  if (m.payload_json?.system_notice) return undefined;
  if (m.status && NOT_DELIVERED.has(m.status)) return undefined;

  const button = m.payload_json?.button as { text?: string } | undefined;
  const document = m.payload_json?.document as { filename?: string | null } | undefined;
  return {
    id: m.id,
    direction: m.direction === 'in' ? 'inbound' : m.direction === 'out' ? 'outbound' : m.direction,
    message_type: m.message_type ?? m.type,
    text: m.body_text ?? m.body ?? button?.text ?? null,
    media_url: hasThumbnail(m) ? (m.media_url ?? null) : null,
    media_mime: m.media_mime ?? null,
    filename: (m.payload_json?.filename as string | undefined) ?? document?.filename ?? null,
    sent_by_user_id: m.sent_by_user_id ?? null,
  };
}

/**
 * O servidor recusou a citação em si (mensagem apagada, sem id no WhatsApp, reação)? Todas as recusas dela falam em
 * "responder". Outro 400 ou 404 no mesmo envio (arquivo grande, formato recusado) segue com o aviso normal de falha.
 */
export function quoteRefused(error: unknown, replyId: string | null | undefined): boolean {
  const response = (error as { response?: { status?: number; data?: { message?: unknown } } } | null | undefined)?.response;
  if (!replyId || (response?.status !== 400 && response?.status !== 404)) return false;
  return /responder/i.test(String(response.data?.message ?? ''));
}

/**
 * A pessoa pode responder agora? Só no WhatsApp (o servidor recusa a citação nos outros canais) e com o campo de
 * mensagem liberado: conversa dela, janela de 24 h aberta, canal que aceita resposta.
 */
export function canReplyNow({ channel, canCompose, isHub }: { channel?: string | null; canCompose: boolean; isHub: boolean }): boolean {
  return canCompose && !isHub && channel === 'whatsapp';
}
