import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/shared/api/client';
import { clientDataMode } from '@/src/features/client/dataMode';
import { connectionsKey, connectProvider, fetchProviders } from './connections';
import type { FitnessSchedule, FitnessWorkoutView, ProviderView } from './types';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Dia em que o treino entra na agenda do relógio: o dia marcado ou, no treino que se repete, o próximo dia dele (hoje conta). */
export function watchDate(schedule: FitnessSchedule, now = new Date()): string {
  const today = iso(now);
  if (schedule.mode === 'once') return schedule.starts_on > today ? schedule.starts_on : today;
  const days = schedule.mode === 'weekly' && schedule.weekdays?.length ? schedule.weekdays : null;
  const first = schedule.starts_on > today ? new Date(`${schedule.starts_on}T12:00:00`) : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  for (let i = 0; i < 7; i++) {
    const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, 12);
    if (!days || days.includes(day.getDay())) return iso(day);
  }
  return today;
}

/** Esportes que o relógio recebe, quando não recebe qualquer parte. */
const ONLY: Partial<Record<ProviderView['id'], string[]>> = { zepp: ['run', 'bike', 'swim'], coros: ['run', 'bike'] };
/** Partes do treino que o relógio recebe, pelo índice: a Zepp só corrida, bike e natação; a COROS só corrida e bike; os outros, todas. */
export const partsFor = (id: ProviderView['id'], parts: FitnessWorkoutView['parts']): number[] =>
  parts.flatMap((p, i) => (!ONLY[id] || (p.type === 'endurance' && ONLY[id].includes(p.sport)) ? [i] : []));

/** Relógios que recebem este treino: os conectados ou, sem nenhum, os que dá para conectar. Sem nenhum liberado, o botão não aparece. */
export function pushTargets(providers: ProviderView[] = [], parts: FitnessWorkoutView['parts'] = []): ProviderView[] {
  // A Zepp sem conexão pede a folha de consentimento, que fica em Relógios: aqui ela só aparece depois de conectada.
  const able = providers.filter((p) => p.state === 'available' && p.can_push && !(p.needs_consent && !p.connected) && partsFor(p.id, parts).length > 0);
  const connected = able.filter((p) => p.connected);
  return connected.length ? connected : able;
}

/** `from`: dia em que o treino vai sozinho para o relógio (a Zepp só guarda 7 dias; o Operax segura o que vem depois). */
export type SendOutcome = 'sent' | 'not_connected' | { from: string };

/** Conecta o relógio se ainda não estiver conectado e manda todas as partes do treino. */
export function useSendToWatch(workout: FitnessWorkoutView) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (provider: ProviderView): Promise<SendOutcome> => {
      if (!provider.connected) {
        await connectProvider(provider.id);
        // A pessoa pode ter fechado a página sem autorizar: quem diz se conectou é o servidor.
        const list = await fetchProviders();
        qc.setQueryData(connectionsKey, list);
        if (!list.find((p) => p.id === provider.id)?.connected) return 'not_connected';
      }
      if (clientDataMode() !== 'live') {
        await new Promise((r) => setTimeout(r, 600));
        return 'sent';
      }
      const date = watchDate(workout.schedule);
      let from: string | undefined;
      for (const part of partsFor(provider.id, workout.parts)) {
        const { data } = await api.post<{ on_watch_from?: string } | undefined>(`/api/public/portal/fitness/workouts/${workout.id}/send/${provider.id}`, { part_index: part, date });
        from = data?.on_watch_from ?? from;
      }
      return from ? { from } : 'sent';
    },
    // Acesso vencido vira "não conectado" no servidor: a lista nova troca o texto do botão.
    onError: () => qc.invalidateQueries({ queryKey: connectionsKey }),
  });
}

/** Motivo que o servidor deu para não enviar (já vem em português para o aluno), quando há um. */
export function sendError(error: unknown): string | null {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : null;
}
