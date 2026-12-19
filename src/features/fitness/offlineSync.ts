import { isAxiosError } from 'axios';
import { isoDate } from '@/src/shared/format';
import { fetchWorkoutsRaw } from './fitnessApi';
import { datesToFetch, doneKey, enforceLimits, isNetworkFailure, keepIds, prune, putDay, readStore, updateStore } from './offlineStore';
import { fitnessOwner } from './owner';
import { pendingDone } from './resultsQueue';

/** Não baixa de novo antes disso (a fila reenvia a cada minuto; o download não precisa). */
const MIN_GAP_MS = 30 * 60_000;
let running = false;
/** Servidor recusou (sem treino liberado, fora do ar): espera antes de tentar de novo, por conta. */
let refused: { who: string; until: number } | null = null;
const SERVER_DOWN_GAP_MS = 5 * 60_000;

/**
 * Baixa os treinos dos próximos dias para usar sem internet, dentro do limite (ver `offlineStore.ts`).
 * Pula o que já foi feito (enviado ou ainda na fila) e limpa o que ficou velho. Sem internet, para quieto
 * e mantém o que já estava guardado. `force`: ignora o intervalo mínimo.
 */
export async function syncOfflineWorkouts(opts: { force?: boolean } = {}): Promise<boolean> {
  const who = fitnessOwner();
  if (!who || running) return false;
  running = true;
  try {
    if (refused?.who === who && Date.now() < refused.until) return false;
    const cur = await readStore(who);
    if (!opts.force && cur.syncedAt && Date.now() - cur.syncedAt < MIN_GAP_MS) return false;
    const today = isoDate(new Date());
    const queued = await pendingDone();
    const fetched: [string, Awaited<ReturnType<typeof fetchWorkoutsRaw>>][] = [];
    let complete = true;
    try {
      for (const date of datesToFetch(today)) {
        if (fitnessOwner() !== who) return false;
        fetched.push([date, await fetchWorkoutsRaw(date)]);
      }
    } catch (e) {
      // Erro do servidor: não mexe no que está guardado. Sem internet no meio: guarda o que já veio e tenta o resto depois.
      if (!isNetworkFailure(e)) {
        const status = isAxiosError(e) ? (e.response?.status ?? 0) : 0;
        refused = { who, until: Date.now() + (status >= 400 && status < 500 && status !== 429 ? MIN_GAP_MS : SERVER_DOWN_GAP_MS) };
        return false;
      }
      if (!fetched.length) return false;
      complete = false;
    }
    refused = null;
    if (fitnessOwner() !== who) return false;
    const keep = await keepIds();
    await updateStore((s) => {
      // O que está na fila não é baixado de novo, mas só vira "feito" quando o servidor confirma (`confirmDone`): ele pode recusar.
      let next = s;
      for (const [date, ws] of fetched) next = putDay(next, date, ws.filter((w) => !queued.includes(doneKey(w.id, date))));
      return { ...enforceLimits(prune(next, today, keep)), syncedAt: complete ? Date.now() : s.syncedAt };
    }, who);
    return true;
  } finally {
    running = false;
  }
}
