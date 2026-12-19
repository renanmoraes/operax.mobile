import { useMemo } from 'react';
import { keepPreviousData, useInfiniteQuery, useQuery, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/src/features/auth/AuthContext';
import { useCan } from '@/src/features/auth/useCan';
import { DEMO_TEAM, useTeamPresence } from '@/src/features/attendance/TeamPresence';
import { sortByPresence } from '@/src/features/attendance/presence';
import { getInboxViewCounts, listConversations } from '@/src/shared/api/conversations.api';
import { listQueues, listTransferTargets, type TeamMember } from '@/src/shared/api/attendance.api';
import { mapApiConversation } from './mapConversation';
import { inboxParams, teamParams, uniqueById, type InboxFilter } from './filters';

const PAGE = 30;

/** Conversas em andamento de toda a empresa (aba Equipe), em páginas. Só para quem tem `conversations:read_all`. */
export function useTeamConversations(filter: InboxFilter, connectionId: string | null, enabled: boolean) {
  const { mode, user } = useAuth();
  const q = useInfiniteQuery({
    queryKey: ['inbox-team', user?.id, connectionId, filter.agent?.id ?? null, filter.queue?.id ?? null, filter.unread],
    enabled: enabled && mode === 'live',
    initialPageParam: 1,
    refetchInterval: 20_000,
    queryFn: ({ pageParam }) => listConversations({ ...teamParams(filter, connectionId), limit: PAGE, page: pageParam }),
    getNextPageParam: (last, pages) => (pages.length * PAGE < last.total ? pages.length + 1 : undefined),
  });
  const items = useMemo(
    () => uniqueById((q.data?.pages ?? []).flatMap((p) => p.data ?? [])).map((c) => mapApiConversation(c, user?.id)),
    [q.data, user?.id],
  );
  return { ...q, items };
}

/** Minhas (`mine`) ou Fila (`queue`), em páginas, com a mesma consulta do site. `total` é o número do servidor. */
export function useInboxList(tab: 'mine' | 'queue', filter: InboxFilter, connectionId: string | null, seesAll: boolean, enabled: boolean) {
  const { mode, user } = useAuth();
  const q = useInfiniteQuery({
    queryKey: ['inbox-list', tab, user?.id, connectionId, seesAll, filter.queue?.id ?? null, filter.unread],
    enabled: enabled && mode === 'live',
    initialPageParam: 1,
    // Reserva se o tempo real cair (o normal é atualizar pelo socket, na hora).
    refetchInterval: 20_000,
    // Trocar o filtro mantém a lista na tela até a nova chegar (o usuário está na chave, então outra conta não aparece).
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam }) => listConversations({ ...inboxParams(tab, filter, connectionId, seesAll), limit: PAGE, page: pageParam }),
    getNextPageParam: (last, pages) => (pages.length * PAGE < last.total ? pages.length + 1 : undefined),
  });
  const items = useMemo(
    () => uniqueById((q.data?.pages ?? []).flatMap((p) => p.data ?? [])).map((c) => mapApiConversation(c, user?.id)),
    [q.data, user?.id],
  );
  return { ...q, items };
}

type ListPages = InfiniteData<Awaited<ReturnType<typeof listConversations>>>;

/**
 * Não lidas de uma conversa, como a lista carregada mais recente mostra (Minhas, Fila ou Equipe): as abas fechadas
 * guardam cópias antigas. A conversa aberta sozinha não traz o número.
 */
export function unreadFromLists(qc: QueryClient, id: string): number | undefined {
  let best: { at: number; unread: number } | null = null;
  for (const key of [['inbox-list'], ['inbox-team']]) {
    for (const q of qc.getQueryCache().findAll({ queryKey: key })) {
      const hit = (q.state.data as ListPages | undefined)?.pages?.flatMap((p) => p.data ?? []).find((c) => c.id === id);
      if (hit && (!best || q.state.dataUpdatedAt > best.at)) best = { at: q.state.dataUpdatedAt, unread: mapApiConversation(hit).unread };
    }
  }
  return best?.unread;
}

/**
 * Números das abas, os mesmos do site (`view-counts`), sem os filtros passageiros: com `mine`, `attendance` é Minhas e
 * `pending` é a fila das filas do atendente; com `all`, a empresa inteira.
 */
export function useViewCounts(scope: 'mine' | 'all', connectionId: string | null, enabled: boolean) {
  const { mode, user } = useAuth();
  const q = useQuery({
    queryKey: ['inbox-team-count', scope, user?.id, connectionId],
    enabled: enabled && mode === 'live',
    refetchInterval: 60_000,
    queryFn: () => getInboxViewCounts({ scope, ...(connectionId ? { connection_id: connectionId } : {}) }),
  });
  return q.data ?? null;
}

export type AgentOption = { id: string; name: string; presence: TeamMember | null };

/** Atendentes para o filtro: com a presença de quem pode vê-la; sem ela, só os nomes (mesma regra do Transferir). */
export function useAgentOptions(enabled: boolean): { agents: AgentOption[]; loading: boolean } {
  const { mode } = useAuth();
  const can = useCan();
  const live = mode === 'live';
  const withPresence = can('teamPresence');
  const source: 'search' | 'users' | null = withPresence ? null : can('teamChat') ? 'search' : can('usersRead') ? 'users' : null;
  const { team, loading } = useTeamPresence(enabled && withPresence);
  const plain = useQuery({
    queryKey: ['transfer-targets', source],
    enabled: enabled && live && source !== null,
    staleTime: 5 * 60_000,
    queryFn: () => listTransferTargets(source!),
  });
  if (withPresence) return { agents: sortByPresence(live ? team : DEMO_TEAM).map((m) => ({ id: m.id, name: m.name, presence: m })), loading };
  return { agents: (plain.data ?? []).map((u) => ({ id: u.id, name: u.name, presence: null })), loading: live && plain.isLoading };
}

export function useQueueOptions(enabled: boolean): { id: string; name: string }[] {
  const { mode } = useAuth();
  const can = useCan();
  const q = useQuery({ queryKey: ['queues'], enabled: enabled && mode === 'live' && can('queuesRead'), staleTime: 5 * 60_000, queryFn: listQueues });
  return mode === 'live' ? q.data ?? [] : DEMO_INBOX_QUEUES;
}

/** Demonstração: o id da fila é o próprio nome que está nas conversas de exemplo. */
const DEMO_INBOX_QUEUES = ['Recepção', 'Comercial', 'Clínica'].map((name) => ({ id: name, name }));
