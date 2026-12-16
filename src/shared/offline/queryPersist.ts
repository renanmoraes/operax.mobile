import { dehydrate, hydrate, type DehydratedState, type Query, type QueryClient } from '@tanstack/react-query';
import { kvDeletePrefix, kvGet, kvSet } from '@/src/shared/db/localDb';
import { isNetworkError } from '@/src/shared/network/network';

/**
 * O que a conta já carregou fica guardado no aparelho (SQLite) e volta ao abrir o app, para dar para ver a agenda,
 * as conversas e os dados sem internet. Ver `docs/offline.md`.
 *
 * - Uma cópia por conta e empresa (`operax_qcache.<lado>.<id>.<empresa>`): nada de uma aparece na outra.
 * - Só respostas boas: erro, "sem internet" (`ok: false`) e consultas marcadas com `meta: { persist: false }` não entram.
 * - Cada consulta vale `MAX_AGE_MS`; passou de `MAX_BYTES`, sai primeiro a mais antiga.
 * - Sair da conta apaga a cópia dela (`forgetAccountCache`, chamado por `clearTokens`).
 */
export const MAX_AGE_MS = 7 * 24 * 3_600_000;
export const MAX_BYTES = 4_000_000;
const SAVE_DELAY_MS = 2_000;
const PREFIX = 'operax_qcache.';

export type PersistedQuery = DehydratedState['queries'][number];

const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, '_');

/** Chave da cópia de uma conta; `null` sem conta (nada é lido nem gravado). */
export function accountCacheKey(kind: 'staff' | 'client' | undefined, id: string | undefined, tenant: string | null | undefined): string | null {
  if (!kind || !id) return null;
  return `${PREFIX}${kind}.${safe(id)}.${safe(tenant || '-')}`;
}

/** Apaga tudo o que um lado (equipe ou cliente) guardou para usar sem internet. */
export function forgetAccountCache(kind: 'staff' | 'client'): Promise<void> {
  return kvDeletePrefix(`${PREFIX}${kind}.`);
}

/** Resposta que não vale guardar: a forma `{ ok: false }` é como algumas APIs dizem "sem internet" ou "erro". */
function isFailurePayload(data: unknown): boolean {
  return !!data && typeof data === 'object' && (data as { ok?: unknown }).ok === false;
}

export function shouldPersist(query: Pick<Query, 'state' | 'meta'>): boolean {
  if (query.meta?.persist === false) return false;
  if (query.state.status !== 'success' || query.state.data === undefined) return false;
  return !isFailurePayload(query.state.data);
}

/**
 * Junta a cópia guardada com o que está na memória: a mais nova de cada consulta fica; as que a memória já soltou
 * (tela fechada há tempo) continuam guardadas até vencer. Depois aplica a idade e o tamanho máximos.
 */
export function mergeEntries(saved: PersistedQuery[], fresh: PersistedQuery[], now: number, limits = { maxAge: MAX_AGE_MS, maxBytes: MAX_BYTES }): PersistedQuery[] {
  const byHash = new Map<string, PersistedQuery>();
  for (const e of [...saved, ...fresh]) {
    const prev = byHash.get(e.queryHash);
    if (!prev || e.state.dataUpdatedAt >= prev.state.dataUpdatedAt) byHash.set(e.queryHash, e);
  }
  const alive = [...byHash.values()]
    .filter((e) => now - e.state.dataUpdatedAt <= limits.maxAge && !isFailurePayload(e.state.data))
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);
  const out: PersistedQuery[] = [];
  let bytes = 0;
  for (const e of alive) {
    const size = JSON.stringify(e).length;
    if (bytes + size > limits.maxBytes) continue;
    bytes += size;
    out.push(e);
  }
  return out;
}

/** Só o que precisa para restaurar (o estado de carregamento e erro não volta). */
function slim(e: PersistedQuery): PersistedQuery {
  return {
    ...e,
    state: { ...e.state, error: null, fetchFailureCount: 0, fetchFailureReason: null, fetchStatus: 'idle', status: 'success', isInvalidated: false },
  };
}

/**
 * Liga a cópia da conta `key`: põe na memória o que estava guardado e passa a guardar cada resposta nova (no máximo
 * a cada 2 s). Devolve quem desliga. Desligar não grava nada (ao sair, a cópia acabou de ser apagada).
 */
export function startQueryPersistence(qc: QueryClient, key: string | null): () => void {
  if (!key) return () => undefined;
  let alive = true;
  let loaded = false;
  let saved: PersistedQuery[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  const save = () => {
    timer = null;
    if (!alive || !loaded) return;
    const fresh = dehydrate(qc, { shouldDehydrateQuery: shouldPersist }).queries.map(slim);
    saved = mergeEntries(saved, fresh, Date.now());
    void kvSet(key, saved);
  };
  const schedule = () => {
    if (!alive || timer) return;
    timer = setTimeout(save, SAVE_DELAY_MS);
  };

  const unsubscribe = qc.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'success') schedule();
  });

  void kvGet<PersistedQuery[]>(key).then((rows) => {
    if (!alive) return;
    saved = mergeEntries(Array.isArray(rows) ? rows : [], [], Date.now());
    // O que a tela já buscou nesse meio-tempo é mais novo e fica (o `hydrate` não passa por cima de dado mais novo).
    if (saved.length) hydrate(qc, { queries: saved, mutations: [] });
    loaded = true;
    schedule();
  });

  return () => {
    alive = false;
    if (timer) clearTimeout(timer);
    timer = null;
    unsubscribe();
  };
}

/**
 * Consulta que já tinha dado e não alcançou o servidor (sem internet, sinal fraco, tempo esgotado): continua mostrando
 * o que tinha, sem virar tela de erro. Erro respondido pelo servidor (4xx/5xx) segue como erro.
 */
export function keepDataOnNetworkError(error: unknown, query: Query<unknown, unknown, unknown, readonly unknown[]>): void {
  if (query.state.data === undefined || !isNetworkError(error)) return;
  query.setState({ status: 'success', error: null, fetchFailureCount: 0, fetchFailureReason: null });
}
