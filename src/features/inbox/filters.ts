import type { Conversation } from '@/src/mocks/data';

/** Abas do Atendimento. `team` (todas as conversas em andamento) só existe para quem tem `conversations:read_all`. */
export type InboxTab = 'mine' | 'queue' | 'team';

export type InboxFilter = {
  /** Atendente (só vale na aba Equipe). */
  agent: { id: string; name: string } | null;
  queue: { id: string; name: string } | null;
  unread: boolean;
};

export const EMPTY_FILTER: InboxFilter = { agent: null, queue: null, unread: false };

/** Quantos filtros valem na aba aberta: o atendente não conta em Minhas e Fila. */
export function activeFilterCount(f: InboxFilter, tab: InboxTab): number {
  return (tab === 'team' && f.agent ? 1 : 0) + (f.queue ? 1 : 0) + (f.unread ? 1 : 0);
}

/** Minhas e Fila já vêm inteiras do servidor: o filtro é aplicado aqui. */
export function applyLocalFilter(items: Conversation[], f: InboxFilter): Conversation[] {
  return items.filter((c) => (!f.queue || c.queueId === f.queue.id) && (!f.unread || c.unread > 0));
}

/** Equipe vem paginada: o filtro vai para o servidor, senão só valeria para a página carregada. */
export function teamParams(f: InboxFilter, connectionId: string | null): Record<string, unknown> {
  return {
    inbox_view: 'active',
    scope: 'all',
    sort_by: 'recent',
    ...(connectionId ? { connection_id: connectionId } : {}),
    ...(f.agent ? { assigned_to: f.agent.id } : {}),
    ...(f.queue ? { queue_id: f.queue.id } : {}),
    ...(f.unread ? { read_state: 'unread' } : {}),
  };
}

/**
 * Minhas e Fila pedem ao servidor a mesma visão do site (`inbox_view`), em páginas e com os filtros lá.
 * A lista antiga (sem `inbox_view`) deixava de fora a conversa devolvida à fila e a que está no robô, e parava em 100.
 */
export function inboxParams(tab: 'mine' | 'queue', f: InboxFilter, connectionId: string | null, seesAll: boolean): Record<string, unknown> {
  return {
    ...(tab === 'mine'
      ? { inbox_view: 'active', scope: 'mine', only_mine: true }
      : { inbox_view: 'pending', scope: seesAll ? 'all' : 'mine', include_automation: true }),
    // Minhas: não lidas primeiro, como o app sempre mostrou; a ordem vem pronta do servidor, página a página.
    sort_by: tab === 'mine' ? 'unread_first' : 'recent',
    ...(connectionId ? { connection_id: connectionId } : {}),
    ...(f.queue ? { queue_id: f.queue.id } : {}),
    ...(f.unread ? { read_state: 'unread' } : {}),
  };
}

/** A lista muda de ordem entre uma página e outra: a mesma conversa pode vir duas vezes. */
export function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
}

/** "Equipe 12"; sem número enquanto a contagem não chegou. */
export function tabLabel(label: string, count: number | null | undefined): string {
  if (count == null) return label;
  return `${label} ${count > 99 ? '99+' : count}`;
}
