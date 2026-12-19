import { QueryCache, QueryClient } from '@tanstack/react-query';
import { kvGet, kvSet } from '@/src/shared/db/localDb';
import { accountCacheKey, forgetAccountCache, keepDataOnNetworkError, mergeEntries, shouldPersist, startQueryPersistence, type PersistedQuery } from '../queryPersist';

jest.mock('expo-network', () => ({ getNetworkStateAsync: jest.fn(async () => ({ isConnected: true })), addNetworkStateListener: jest.fn() }));

const entry = (hash: string, at: number, data: unknown = { v: hash }): PersistedQuery =>
  ({ queryKey: [hash], queryHash: hash, state: { data, dataUpdatedAt: at, status: 'success' } }) as unknown as PersistedQuery;

const offlineError = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK', request: {} });

describe('queryPersist', () => {
  it('chave por conta e empresa; sem conta não grava', () => {
    expect(accountCacheKey('staff', 'u1', 't1')).toBe('operax_qcache.staff.u1.t1');
    expect(accountCacheKey('client', 'c:1', null)).toBe('operax_qcache.client.c_1.-');
    expect(accountCacheKey(undefined, 'u1', 't1')).toBeNull();
  });

  it('junta guardado e memória: fica o mais novo, o que venceu sai, o limite de tamanho tira o mais antigo', () => {
    const now = 10_000_000_000;
    const merged = mergeEntries([entry('a', now - 100), entry('b', now - 50), entry('velho', now - 8 * 86_400_000)], [entry('a', now)], now);
    expect(merged.map((e) => e.queryHash)).toEqual(['a', 'b']);
    expect(merged[0].state.dataUpdatedAt).toBe(now);
    const size = JSON.stringify(entry('a', now)).length;
    const small = mergeEntries([entry('a', now - 1), entry('b', now)], [], now, { maxAge: 1e12, maxBytes: size + 5 });
    expect(small.map((e) => e.queryHash)).toEqual(['b']);
  });

  it('não guarda falha disfarçada de resposta nem consulta marcada para não guardar', () => {
    const q = (data: unknown, meta?: Record<string, unknown>) => ({ state: { status: 'success', data }, meta }) as never;
    expect(shouldPersist(q({ ok: true, items: [] }))).toBe(true);
    expect(shouldPersist(q({ ok: false, code: 'offline' }))).toBe(false);
    expect(shouldPersist(q([1], { persist: false }))).toBe(false);
  });

  it('sem internet a tela que já tinha dado continua com ele; sem dado segue como erro', async () => {
    const qc = new QueryClient({ queryCache: new QueryCache({ onError: keepDataOnNetworkError }), defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(['agenda'], { ok: true, items: [1] });
    await qc.fetchQuery({ queryKey: ['agenda'], queryFn: () => Promise.reject(offlineError()), staleTime: 0 }).catch(() => undefined);
    expect(qc.getQueryState(['agenda'])?.status).toBe('success');
    expect(qc.getQueryData(['agenda'])).toEqual({ ok: true, items: [1] });

    await qc.fetchQuery({ queryKey: ['vazio'], queryFn: () => Promise.reject(offlineError()) }).catch(() => undefined);
    expect(qc.getQueryState(['vazio'])?.status).toBe('error');

    // Erro respondido pelo servidor não é mascarado.
    const http = Object.assign(new Error('500'), { response: { status: 500 } });
    await qc.fetchQuery({ queryKey: ['agenda'], queryFn: () => Promise.reject(http), staleTime: 0 }).catch(() => undefined);
    expect(qc.getQueryState(['agenda'])?.status).toBe('error');
    qc.clear();
  });

  it('guarda o que a conta carregou, devolve ao abrir de novo e some ao sair da conta', async () => {
    jest.useFakeTimers();
    const key = accountCacheKey('staff', 'u1', 't1')!;
    const a = new QueryClient();
    const stopA = startQueryPersistence(a, key);
    await jest.advanceTimersByTimeAsync(0);
    await a.fetchQuery({ queryKey: ['bookings', '2026-12-16'], queryFn: async () => ({ ok: true, items: ['corte'] }) });
    await jest.advanceTimersByTimeAsync(2_500);
    stopA();
    expect(await kvGet<PersistedQuery[]>(key)).toHaveLength(1);

    // App reaberto (memória vazia): a agenda do dia volta do aparelho.
    const b = new QueryClient();
    const stopB = startQueryPersistence(b, key);
    await jest.advanceTimersByTimeAsync(0);
    expect(b.getQueryData(['bookings', '2026-12-16'])).toEqual({ ok: true, items: ['corte'] });
    stopB();

    // Outra conta não enxerga.
    const c = new QueryClient();
    const stopC = startQueryPersistence(c, accountCacheKey('staff', 'u2', 't1'));
    await jest.advanceTimersByTimeAsync(0);
    expect(c.getQueryData(['bookings', '2026-12-16'])).toBeUndefined();
    stopC();
    [a, b, c].forEach((x) => x.clear());

    await forgetAccountCache('staff');
    expect(await kvGet(key)).toBeNull();
    jest.useRealTimers();
  });

  it('a limpeza de um lado não apaga o outro', async () => {
    await kvSet('operax_qcache.client.c1.t1', [entry('x', Date.now())]);
    await forgetAccountCache('staff');
    expect(await kvGet('operax_qcache.client.c1.t1')).not.toBeNull();
  });
});
