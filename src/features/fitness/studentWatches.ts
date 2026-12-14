import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/shared/api/client';
import { clientDataMode } from '@/src/features/client/dataMode';

const W = '/api/public/portal/fitness/watches';
const key = ['fitness', 'student-watches'] as const;

export type WatchChannel = 'strava' | 'apple_health' | 'health_connect';

/**
 * Relógio sem conexão própria com o Operax (BETTDOW): o aluno diz qual usa e o treino chega por um canal que ele já tem.
 * Não é conexão: adicionar ou tirar não mexe no Strava nem no Saúde do celular.
 */
export interface StudentWatch {
  brand: string;
  label: string;
  app: string;
  models: string[];
  channels: { id: WatchChannel; connected: boolean | null }[];
  watch: { model: string | null; channel: WatchChannel | null } | null;
  last_activity: { started_at: string; identified: boolean; app?: string | null } | null;
}

/** Vazio na demonstração, com a marca desligada para a empresa e em servidor que ainda não tem a rota. */
export function useStudentWatches() {
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      if (clientDataMode() !== 'live') return [];
      const { data } = await api.get(W);
      return (Array.isArray(data) ? data : []) as StudentWatch[];
    },
    retry: false,
  });
}

export function useSaveStudentWatch(brand: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (w: { model: string | null; channel: WatchChannel | null } | null) => (w ? api.put(`${W}/${brand}`, w) : api.delete(`${W}/${brand}`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
}

/** Canais que existem neste aparelho: o Saúde da Apple só no iPhone, o Health Connect só no Android. */
export function phoneChannels(w: StudentWatch, platform: 'ios' | 'android' | null): WatchChannel[] {
  return w.channels.map((c) => c.id).filter((id) => id === 'strava' || (id === 'apple_health' ? platform === 'ios' : platform === 'android'));
}

export type WatchStatus = 'noChannel' | 'pick' | 'received' | 'viaApp' | 'unidentified' | 'connect' | 'test';

/** A situação na linha do relógio. Só diz `received` quando o registro mostra de onde veio. */
export function studentWatchStatus(w: StudentWatch, healthConnected: boolean): WatchStatus {
  if (!w.channels.length) return 'noChannel';
  const id = w.watch?.channel;
  if (!id) return 'pick';
  if (w.last_activity?.identified) return 'received';
  if (w.last_activity?.app) return 'viaApp';
  const connected = id === 'strava' ? !!w.channels.find((c) => c.id === id)?.connected : healthConnected;
  if (!connected) return 'connect';
  return w.last_activity ? 'unidentified' : 'test';
}
