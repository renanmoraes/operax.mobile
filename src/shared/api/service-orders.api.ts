import { api } from './client';
import { appendUpload, type UploadFile } from './upload';

/** Ordem de Serviço pela equipe: as mesmas rotas do site (`/api/apps/service-orders`). */

export const OS_STATUSES = [
  'draft', 'pending_approval', 'approved', 'scheduled', 'assigned', 'in_progress', 'on_hold',
  'waiting_customer', 'waiting_material', 'waiting_third_party', 'completed', 'accepted', 'cancelled', 'reopened', 'archived',
] as const;
export type OsStatus = (typeof OS_STATUSES)[number];
export type OsPriority = 'low' | 'normal' | 'high' | 'urgent' | 'critical';

/** Copiado de `service-order.constants.ts` do servidor: para onde cada etapa pode ir. */
export const OS_TRANSITIONS: Record<OsStatus, OsStatus[]> = {
  draft: ['pending_approval', 'approved', 'cancelled'],
  pending_approval: ['approved', 'cancelled'],
  approved: ['scheduled', 'assigned', 'cancelled'],
  scheduled: ['assigned', 'in_progress', 'on_hold', 'cancelled'],
  assigned: ['in_progress', 'on_hold', 'cancelled'],
  in_progress: ['on_hold', 'waiting_customer', 'waiting_material', 'waiting_third_party', 'completed', 'cancelled'],
  on_hold: ['assigned', 'in_progress', 'cancelled'],
  waiting_customer: ['in_progress', 'cancelled'],
  waiting_material: ['in_progress', 'cancelled'],
  waiting_third_party: ['in_progress', 'cancelled'],
  completed: ['accepted', 'reopened'],
  accepted: ['reopened', 'archived'],
  cancelled: ['reopened', 'archived'],
  reopened: ['assigned', 'in_progress', 'on_hold'],
  archived: [],
};

/** Etapas que pedem mais uma permissão além de `service_orders:transition`. */
export const OS_EXTRA_PERM: Partial<Record<OsStatus, string>> = {
  cancelled: 'service_orders:cancel',
  reopened: 'service_orders:reopen',
  archived: 'service_orders:archive',
};

/** Etapas que pedem o motivo (o servidor recusa sem). */
export const OS_NEEDS_REASON: OsStatus[] = ['cancelled', 'reopened'];

export type OsListItem = {
  id: string;
  display_code: string;
  title: string;
  status: OsStatus;
  priority: OsPriority;
  due_at: string | null;
  scheduled_start_at?: string | null;
  updated_at?: string | null;
  contact?: { id?: string; name?: string | null } | null;
  responsible?: { id?: string; name?: string | null } | null;
};

export type OsChecklistItem = { id: string; title: string; item_type: string; is_required: boolean; required_for_status: OsStatus | null; status: 'pending' | 'completed' | 'failed' | 'skipped' | string; position: number };
export type OsAttachment = { id: string; attachment_type: string; checklist_item_id: string | null; created_at?: string; media?: { id: string; mime_type: string | null; file_name: string | null } | null };
export type OsDetail = OsListItem & {
  description: string;
  execution_summary: string | null;
  type?: { id: string; name: string } | null;
  vehicle?: { id: string; plate: string; brand: string | null; model: string | null } | null;
  mileage?: number | null;
  checklist_items: OsChecklistItem[];
  attachments: OsAttachment[];
  version?: number;
};
export type OsType = { id: string; name: string; is_active?: boolean };

export async function listServiceOrders(params: { search?: string; responsible_user_id?: string; status?: string; page?: number; limit?: number }): Promise<{ items: OsListItem[]; total: number }> {
  const { data } = await api.get('/api/apps/service-orders/orders', { params: { page: 1, limit: 50, sort_by: 'updated_at', sort_dir: 'desc', ...params } });
  return { items: Array.isArray(data?.data) ? data.data : [], total: Number(data?.total ?? 0) };
}
export async function getServiceOrder(id: string): Promise<OsDetail> {
  const { data } = await api.get(`/api/apps/service-orders/orders/${id}`);
  return { ...data, checklist_items: [...(data?.checklist_items ?? [])].sort((a: OsChecklistItem, b: OsChecklistItem) => a.position - b.position), attachments: data?.attachments ?? [] } as OsDetail;
}
export async function listServiceOrderTypes(): Promise<OsType[]> {
  const { data } = await api.get('/api/apps/service-orders/types');
  const list = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
  return (list as OsType[]).filter((t) => t.is_active !== false);
}
export type CreateOsInput = { type_id: string; contact_id: string; title: string; description: string; priority?: OsPriority; vehicle_id?: string; responsible_user_id?: string; due_at?: string };
export async function createServiceOrder(input: CreateOsInput): Promise<OsDetail> {
  const { data } = await api.post('/api/apps/service-orders/orders', { kind: 'work', source_type: 'manual', ...input });
  return data as OsDetail;
}
export async function transitionServiceOrder(id: string, to: OsStatus, opts: { reason?: string; execution_summary?: string; notify_customer?: boolean; idempotency_key: string }): Promise<void> {
  await api.post(`/api/apps/service-orders/orders/${id}/transition`, { to_status: to, ...opts, source: 'user' });
}
export async function assignServiceOrder(id: string, userId: string): Promise<void> {
  await api.post(`/api/apps/service-orders/orders/${id}/assign`, { user_id: userId, role: 'responsible' });
}
/** Foto ou assinatura: multipart com o arquivo no campo `file`. Com `checklistItemId`, o item fica concluído. */
export async function uploadServiceOrderAttachment(id: string, file: UploadFile, opts: { type: 'before' | 'during' | 'after' | 'checklist' | 'other'; checklistItemId?: string }): Promise<void> {
  const form = new FormData();
  await appendUpload(form, 'file', file);
  await api.post(`/api/apps/service-orders/orders/${id}/attachments`, form, {
    params: { type: opts.type, ...(opts.checklistItemId ? { checklist_item_id: opts.checklistItemId } : {}) },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120_000,
  });
}
export async function attachmentUrl(id: string, attachmentId: string): Promise<string> {
  const { data } = await api.get(`/api/apps/service-orders/orders/${id}/attachments/${attachmentId}/signed-url`);
  return data?.url as string;
}
export async function setChecklistItem(id: string, itemId: string, status: 'completed' | 'pending'): Promise<void> {
  await api.patch(`/api/apps/service-orders/orders/${id}/checklist/${itemId}`, { status });
}
