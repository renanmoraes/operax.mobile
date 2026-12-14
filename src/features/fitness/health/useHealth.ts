import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { kvGet, kvSet } from '@/src/shared/db/localDb';
import { fitnessOwner, ownedKey } from '../owner';
import { getHealthAvailability, readRecentWorkouts, requestHealthAccess } from './healthStore';
import type { HealthWorkout } from './mapWorkouts';
import { pendingBatches, rememberSent } from './healthSend';
import { sendHealthWorkouts } from '../fitnessApi';

/**
 * Estado da conexão com o Saúde / Health Connect. Os treinos lidos aparecem na tela de relógios e vão para o
 * Operax (`POST /fitness/health/workouts`), onde casam com o treino do dia e alimentam o ritmo de referência.
 */

/**
 * Por conta e no banco local: os treinos do Saúde de um aluno não aparecem para outro que entrar no mesmo
 * celular, e 30 dias de treinos passam do limite de ~2 KB do armazenamento seguro.
 */
const stateKey = (who: string) => ownedKey('operax_health_connected', who);
const key = ['fitness', 'health'] as const;
/** A lista na tela também é por dono: o resultado de uma sincronização nunca cai na conta de outro. */
const stateQueryKey = (who: string) => [...key, 'state', who] as const;

export type HealthState = { connected: boolean; lastSyncAt: string | null; workouts: HealthWorkout[] };

async function loadState(who: string): Promise<HealthState> {
  const k = stateKey(who);
  // Os treinos da última sincronização ficam guardados: reabrir a tela não zera a lista.
  const saved = k ? await kvGet<{ lastSyncAt: string | null; workouts?: HealthWorkout[] }>(k) : null;
  if (!saved) return { connected: false, lastSyncAt: null, workouts: [] };
  return { connected: true, lastSyncAt: saved.lastSyncAt, workouts: Array.isArray(saved.workouts) ? saved.workouts : [] };
}

export function useHealthAvailability() {
  return useQuery({ queryKey: [...key, 'availability'], queryFn: getHealthAvailability, staleTime: 60_000 });
}

export function useHealthState() {
  const who = fitnessOwner();
  return useQuery({ queryKey: stateQueryKey(who), queryFn: () => loadState(who) });
}

type Owned = { who: string; state: HealthState; sent?: boolean };

/**
 * `who`: o dono que pediu, guardado ANTES da leitura (que demora). Se a pessoa trocou de conta no meio,
 * o resultado vai só para a chave e para a lista de quem pediu, nunca para a conta que entrou depois.
 */
function syncNow(who: string): Promise<Owned> {
  return inTurn(who, async () => saveAndSend(who, await readRecentWorkouts(30)));
}

/** Uma leitura por vez em cada conta: a automática e a do botão ao mesmo tempo mandariam os mesmos treinos em dobro. */
const turns = new Map<string, Promise<unknown>>();
function inTurn<T>(who: string, job: () => Promise<T>): Promise<T> {
  const mine = (turns.get(who) ?? Promise.resolve()).then(job, job);
  turns.set(who, mine.catch(() => undefined));
  return mine;
}

async function saveAndSend(who: string, workouts: HealthWorkout[], now = Date.now()): Promise<Owned> {
  const lastSyncAt = new Date(now).toISOString();
  const k = stateKey(who);
  if (k) await kvSet(k, { lastSyncAt, workouts });
  const sent = await sendPending(who, workouts);
  return { who, state: { connected: true, lastSyncAt, workouts }, sent };
}

/** Abrir e fechar o app várias vezes seguidas não relê o Saúde a cada vez. */
const AUTO_SYNC_EVERY_MS = 10 * 60_000;
/** Última tentativa, mesmo a que falhou: acesso retirado nos ajustes não pode virar uma leitura a cada volta ao app. */
const lastTry = new Map<string, number>();
const recent = (at: number | undefined, now: number) => {
  // Relógio do celular que voltou no tempo dá negativo: lê de novo em vez de esperar.
  const elapsed = at === undefined || Number.isNaN(at) ? Infinity : now - at;
  return elapsed >= 0 && elapsed < AUTO_SYNC_EVERY_MS;
};

/**
 * Leitura sozinha, para quem já conectou: o treino do Apple Watch (ou do Galaxy) entra ao abrir o app, sem a pessoa
 * procurar o botão Sincronizar. Nunca pede acesso. Devolve `null` quando não havia o que fazer.
 */
export async function autoSyncHealth(now = Date.now()): Promise<Owned | null> {
  const who = fitnessOwner();
  if (!who) return null;
  return inTurn(who, async () => {
    try {
      const before = await loadState(who);
      if (!before.connected || recent(lastTry.get(who), now)) return null;
      if (before.lastSyncAt && recent(Date.parse(before.lastSyncAt), now)) return null;
      lastTry.set(who, now);
      const workouts = await readRecentWorkouts(30);
      // Desconectou ou saiu da conta durante a leitura: gravar agora religaria a conexão sem a pessoa pedir.
      if (fitnessOwner() !== who || !(await loadState(who)).connected) return null;
      return await saveAndSend(who, workouts, now);
    } catch {
      return null; // acesso retirado nos ajustes ou leitura que falhou: tenta depois do intervalo
    }
  });
}

/** Ids já enviados ao Operax, por conta: o mesmo treino não sobe de novo a cada sincronização. */
const sentKey = (who: string) => ownedKey('operax_health_sent', who);

/**
 * Manda ao Operax os treinos que ainda não foram. Falha (sem internet, servidor fora) não apaga a lista da tela
 * nem marca como enviado: a próxima sincronização tenta de novo, e o backend não duplica.
 */
async function sendPending(who: string, workouts: HealthWorkout[]): Promise<boolean> {
  const k = sentKey(who);
  if (!k) return false;
  let sent = (await kvGet<string[]>(k)) ?? [];
  let any = false;
  for (const batch of pendingBatches(workouts, sent)) {
    // A leitura do Saúde demora: se a pessoa trocou de conta no meio, o envio iria com o login da outra empresa.
    if (fitnessOwner() !== who) return any;
    let failed: string[] = [];
    try {
      failed = (await sendHealthWorkouts(batch)).failed ?? [];
    } catch {
      return any;
    }
    if (fitnessOwner() !== who) return any;
    // O que o servidor não conseguiu gravar volta na próxima sincronização (ele não duplica o que já entrou).
    sent = rememberSent(sent, batch.filter((w) => !failed.includes(w.external_id)));
    await kvSet(k, sent);
    any = any || failed.length < batch.length;
  }
  return any;
}

/** Só atualiza a lista na tela se quem pediu ainda é a conta aberta (senão o cache dela já foi limpo). */
function applyIfCurrent(qc: ReturnType<typeof useQueryClient>, r: Owned) {
  if (!r.who || r.who !== fitnessOwner()) return;
  qc.setQueryData(stateQueryKey(r.who), r.state);
  // Treino novo no Operax: a ficha do dia, o histórico e os últimos importados precisam mostrar.
  if (r.sent) void qc.invalidateQueries({ queryKey: ['fitness'] });
}

/** Lê o Saúde ao abrir o app e ao voltar para ele. `account`: muda quando a pessoa troca de conta ou de empresa. */
export function useAutoSyncHealth(account: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const run = async () => {
      const r = await autoSyncHealth();
      if (r) applyIfCurrent(qc, r);
    };
    void run();
    // Logo depois de entrar ou trocar de empresa, a conta ainda está em troca e a primeira não lê; esta pega.
    const later = setTimeout(() => void run(), 3_000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void run();
    });
    return () => {
      clearTimeout(later);
      sub.remove();
    };
  }, [qc, account]);
}

export function useConnectHealth() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const who = fitnessOwner();
      await requestHealthAccess();
      return syncNow(who);
    },
    onSuccess: (r) => applyIfCurrent(qc, r),
  });
}

export function useSyncHealth() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => syncNow(fitnessOwner()), onSuccess: (r) => applyIfCurrent(qc, r) });
}

export function useDisconnectHealth() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<Owned> => {
      const who = fitnessOwner();
      const k = stateKey(who);
      if (k) await kvSet(k, null);
      return { who, state: { connected: false, lastSyncAt: null, workouts: [] } };
    },
    onSuccess: (r) => applyIfCurrent(qc, r),
  });
}
