import { OS_EXTRA_PERM, OS_TRANSITIONS, type OsChecklistItem, type OsStatus } from '@/src/shared/api/service-orders.api';

/** Para onde a OS pode ir agora, só com as etapas que a pessoa tem permissão de usar. */
export function nextStatuses(status: OsStatus, can: (perm: string) => boolean): OsStatus[] {
  if (!can('service_orders:transition')) return [];
  return (OS_TRANSITIONS[status] ?? []).filter((to) => {
    const extra = OS_EXTRA_PERM[to];
    return !extra || can(extra);
  });
}

/** Itens que pedem foto, documento ou assinatura: concluem quando a evidência sobe. */
export const isEvidenceItem = (item: Pick<OsChecklistItem, 'item_type'>) => ['photo', 'document', 'signature'].includes(item.item_type);

/** Itens obrigatórios ainda abertos: travam a conclusão (o servidor confere do mesmo jeito). */
export function blockingItems(items: OsChecklistItem[], to: OsStatus): OsChecklistItem[] {
  if (to !== 'completed') return [];
  return items.filter((i) => i.is_required && i.status !== 'completed');
}

/** Etapas "andando": a OS está com alguém trabalhando nela. */
export const OPEN_STATUSES: OsStatus[] = ['approved', 'scheduled', 'assigned', 'in_progress', 'on_hold', 'waiting_customer', 'waiting_material', 'waiting_third_party', 'reopened'];
