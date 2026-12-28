import { api } from './client';
import { appendUpload } from './upload';

export type ApiConversation = {
  id: string;
  status?: string;
  channel?: string;
  contact_id?: string;
  current_queue_id?: string | null;
  current_queue_name?: string | null;
  assigned_user_id?: string | null;
  assigned_user_name?: string | null;
  unread_count?: number;
  last_customer_message_at?: string | null;
  service_window_expires_at?: string | null;
  contact?: {
    id?: string;
    name?: string | null;
    phone_e164?: string | null;
  };
  preview?: string | null;
  last_message_preview?: string | null;
  /** Número/conexão por onde a conversa chegou (empresa com vários números). */
  connection_id?: string | null;
  /** Número pelo qual a conversa responde (conversa → fila → principal); só no detalhe. */
  outbound_connection_id?: string | null;
  /** Resumo e leitura da IA (só com o app de IA da empresa). */
  ai_summary?: string | null;
  ai_summary_status?: 'pending' | 'ready' | 'skipped' | 'failed' | null;
  ai_summary_at?: string | null;
  ai_summary_rating?: 'up' | 'down' | null;
  ai_sentiment?: string | null;
  ai_sentiment_score?: number | null;
  ai_primary_intent?: string | null;
};

/** Mensagem citada, como a linha do tempo devolve em `reply_to` (formato igual ao do site). */
export type ApiReplyPreview = {
  /** `null` quando a mensagem citada não está disponível para quem vê. */
  id: string | null;
  unavailable?: boolean;
  direction?: string;
  message_type?: string;
  /** Texto ou legenda da mensagem citada. */
  text?: string | null;
  /** Miniatura (só imagem e figurinha). */
  media_url?: string | null;
  media_mime?: string | null;
  filename?: string | null;
  sent_by_user_id?: string | null;
  deleted?: boolean;
};

export type ApiMessage = {
  id: string;
  /** A linha do tempo do contato junta as conversas dele: de qual conversa e canal esta mensagem é. */
  conversation_id?: string;
  source_channel?: string | null;
  source_connection_id?: string | null;
  direction?: 'inbound' | 'outbound' | string;
  type?: string;
  body?: string | null;
  caption?: string | null;
  status?: string;
  created_at?: string;
  media_id?: string | null;
  message_type?: string;
  /** Campos atuais da API (`conversation_messages`); `body`/`type` ficam para respostas antigas. */
  body_text?: string | null;
  media_url?: string | null;
  media_mime?: string | null;
  template_name?: string | null;
  /** Id da mensagem na Meta: sem ele a mensagem não pode ser citada numa resposta. */
  external_message_id?: string | null;
  sent_by_user_id?: string | null;
  deleted_at?: string | null;
  /** Mensagem que esta respondeu com o "responder" do WhatsApp (ausente = não citou nada). */
  reply_to?: ApiReplyPreview;
  /** Só em `message_type: 'location'`. */
  location_latitude?: string | number | null;
  location_longitude?: string | number | null;
  location_name?: string | null;
  location_address?: string | null;
  payload_json?: ({ pix?: { key: string; key_type: string; holder_name: string }; caption?: string; filename?: string } & Record<string, unknown>) | null;
};

/** Reenvia uma mensagem que falhou: a mesma bolha volta para a fila. */
export async function retryConversationMessage(conversationId: string, messageId: string) {
  const { data } = await api.post(`/api/conversations/${conversationId}/messages/${messageId}/retry`);
  return data as { queued: boolean };
}

export async function listConversations(params?: Record<string, unknown>) {
  const { data } = await api.get('/api/conversations', { params });
  return data as { data: ApiConversation[]; total: number; page: number; limit: number };
}

/** Contagem das abas do Atendimento; `scope: 'all'` conta a empresa inteira (precisa de `conversations:read_all`). */
export async function getInboxViewCounts(params?: Record<string, unknown>) {
  const { data } = await api.get('/api/conversations/view-counts', { params });
  return data as Record<'attendance' | 'pending', { conversations: number; unread_messages: number }>;
}

export async function getMyHistory(params?: Record<string, unknown>) {
  const { data } = await api.get('/api/conversations/my-history', { params });
  return data as { data: ApiConversation[]; total: number };
}

export async function getConversation(id: string) {
  const { data } = await api.get(`/api/conversations/${id}`);
  return data as ApiConversation;
}

/**
 * Linha do tempo do contato (mesma rota do Operax web): as mensagens mais recentes, em ordem.
 * `/messages` só pagina para trás a partir de `before_id` e, sem ele, volta vazio.
 */
export async function getConversationMessages(id: string, limit = 50) {
  const { data } = await api.get(`/api/conversations/${id}/timeline`, {
    params: { limit: Math.min(limit, 100) },
  });
  // API pode devolver { messages } ou array
  if (Array.isArray(data)) return { messages: data as ApiMessage[], hasMore: false };
  return data as { messages: ApiMessage[]; hasMore?: boolean };
}

export async function markConversationRead(id: string) {
  await api.post(`/api/conversations/${id}/read`);
}

export async function sendTextMessage(id: string, body: string, replyToMessageId?: string | null) {
  const { data } = await api.post(`/api/conversations/${id}/messages`, {
    type: 'text',
    body,
    ...(replyToMessageId ? { reply_to_message_id: replyToMessageId } : {}),
  });
  return data;
}

/** O servidor recusou porque o contato já tem outro atendimento em andamento. */
export function isConversationAlreadyOpenError(error: unknown): boolean {
  return (error as { response?: { data?: { code?: unknown } } })?.response?.data?.code === 'CONVERSATION_ALREADY_OPEN';
}

/** Id do atendimento em andamento, quando o servidor diz qual é. */
export function openConversationIdFromError(error: unknown): string | null {
  const data = (error as { response?: { data?: { code?: unknown; open_conversation_id?: unknown } } })?.response?.data;
  return data?.code === 'CONVERSATION_ALREADY_OPEN' && typeof data.open_conversation_id === 'string' ? data.open_conversation_id : null;
}

export async function claimConversation(id: string) {
  const { data } = await api.post(`/api/conversations/${id}/claim`);
  return data;
}

export async function releaseConversation(id: string) {
  await api.post(`/api/conversations/${id}/release`);
}

export async function transferConversation(id: string, target_user_id: string) {
  const { data } = await api.post(`/api/conversations/${id}/transfer`, { target_user_id });
  return data;
}

export async function transferConversationToQueue(id: string, target_queue_id: string) {
  const { data } = await api.post(`/api/conversations/${id}/transfer-queue`, { target_queue_id });
  return data;
}

export async function closeConversation(id: string) {
  const { data } = await api.patch(`/api/conversations/${id}/close`, {});
  return data;
}

/**
 * Prazo do envio pelo tamanho: áudio e arquivo pequeno falham logo (a pessoa vê o erro e tenta de novo); vídeo grande no
 * 4G leva minutos, e desistir antes faria a pessoa enviar de novo e o cliente receber duas vezes.
 */
export function mediaTimeoutMs(type: string, size?: number | null): number {
  if (type.startsWith('audio/')) return 60_000;
  if (size != null && size < 8 * 1024 * 1024) return 120_000;
  return 15 * 60_000;
}

export async function sendMediaMessage(
  conversationId: string,
  file: { uri: string; name: string; type: string; size?: number | null },
  caption?: string,
  replyToMessageId?: string | null,
): Promise<{ compressing?: boolean }> {
  const form = new FormData();
  // O servidor lê o multipart em ordem: a citação e a legenda precisam vir ANTES do arquivo.
  if (replyToMessageId) form.append('reply_to_message_id', replyToMessageId);
  if (caption) form.append('caption', caption);
  await appendUpload(form, 'file', { uri: file.uri, name: file.name, type: file.type });
  const { data } = await api.post(`/api/conversations/${conversationId}/messages/media`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: mediaTimeoutMs(file.type, file.size),
  });
  return data;
}
