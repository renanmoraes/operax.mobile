import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ProviderView, WatchKind } from './types';

/**
 * Para que lado cada integração leva o treino:
 *
 * - **Envia** (Operax → relógio): o treino do plano aparece no relógio para o aluno seguir as etapas.
 *   Garmin pelo backend (Training API, `pushWorkout`) e Apple Watch direto do iPhone (WorkoutKit,
 *   `appleWatch.ts`). Zepp e COROS também pelo backend, só nos esportes que elas aceitam.
 * - **Recebe** (relógio → Operax): o treino gravado no relógio entra sozinho e marca o dia do plano.
 *   Garmin, Strava e Polar pelo backend; Apple Watch pelo Saúde do iPhone; Galaxy Watch, Pixel Watch e
 *   outros pelo Health Connect do Android.
 */

export type HealthPlatform = 'ios' | 'android' | null;

/** Marcas que a tela mostra: as do backend mais as que chegam pelo celular. */
export type BrandId = ProviderView['id'] | 'galaxy' | 'bettdow' | 'healthconnect' | 'applehealth';

export interface SendTarget {
  id: 'garmin' | 'coros';
  label: string;
  state: ProviderView['state'];
  connected: boolean;
}

/** Relógios com conta que recebem o treino do plano (o Apple Watch não tem conta: `appleWatch.ts`). A conexão é a mesma de importar: conectou a Garmin, vale para os dois lados. */
export function sendTargets(providers: ProviderView[] = []): SendTarget[] {
  const garmin = providers.find((p) => p.id === 'garmin');
  const coros = providers.find((p) => p.id === 'coros');
  return [
    { id: 'garmin', label: garmin?.label ?? 'Garmin', state: garmin?.state ?? 'soon', connected: !!garmin?.connected },
    { id: 'coros', label: 'COROS', state: coros?.state ?? 'soon', connected: !!coros?.connected },
  ];
}

/**
 * Integrações que trazem o treino feito. O Apple Watch do backend sai da lista: ele entra pelo
 * Saúde do iPhone, que tem cartão próprio.
 */
export function receiveProviders(providers: ProviderView[] = []) {
  const list = providers.filter((p) => p.id !== 'apple');
  return { ready: list.filter((p) => p.state === 'available'), soon: list.filter((p) => p.state === 'soon') };
}

/** Uma linha da tela de Relógios: o app/relógio, se já dá para conectar e o estado da conexão. */
export interface IntegrationItem {
  id: ProviderView['id'];
  label: string;
  state: ProviderView['state'];
  connected: boolean;
  /** Dados do backend (status, última sincronização, envio). Ausente no relógio que ainda não chegou ao backend. */
  provider?: ProviderView;
}

/** Só traz o treino feito (não é relógio): o Strava. O resto é relógio, que manda o plano e traz o treino. */
const APPS_ONLY_IN: ProviderView['id'][] = ['strava'];
/** Relógios na ordem da tela: os mais usados no Brasil primeiro. */
const WATCH_ORDER: ProviderView['id'][] = ['garmin', 'polar', 'apple', 'coros', 'zepp'];

/**
 * A tela de Relógios em dois grupos, cada app uma vez: relógios (uma conexão só, que manda o treino do plano e traz o
 * treino feito) e apps que só trazem o treino feito (Strava). Em cada grupo, conectados primeiro, depois os que dá
 * para conectar, depois os que vêm em breve.
 *
 * `appleHealth`: no iPhone, a conexão com o Saúde, que é a do Apple Watch (ele não tem conta nem conexão no servidor).
 * Fora do iPhone, nulo.
 */
export function watchGroups(providers: ProviderView[] = [], appleHealth: { connected: boolean } | null = null) {
  const byId = new Map(providers.map((p) => [p.id, p]));
  const item = (id: ProviderView['id'], fallback: string): IntegrationItem => {
    const p = byId.get(id);
    if (id === 'apple' && appleHealth) return { id, label: p?.label ?? fallback, state: 'available', connected: appleHealth.connected };
    return { id, label: p?.label ?? fallback, state: p?.state ?? 'soon', connected: !!p?.connected, provider: p };
  };
  const rank = (i: IntegrationItem) => (i.connected ? 0 : i.state === 'available' ? 1 : 2);
  const sort = (list: IntegrationItem[]) => list.map((i, n) => ({ i, n })).sort((a, b) => rank(a.i) - rank(b.i) || a.n - b.n).map((x) => x.i);
  const known = new Set<string>([...WATCH_ORDER, ...APPS_ONLY_IN]);
  const watches = [
    ...WATCH_ORDER.map((id) => item(id, id === 'apple' ? 'Apple Watch' : id[0].toUpperCase() + id.slice(1))),
    // Relógio novo que o backend passe a listar entra no fim, sem esperar a tela conhecer.
    ...providers.filter((p) => !known.has(p.id)).map((p) => item(p.id, p.label)),
  ];
  return {
    watches: sort(watches),
    apps: sort(APPS_ONLY_IN.filter((id) => byId.has(id)).map((id) => item(id, id))),
  };
}

/** O que o aluno já ligou, para os resumos (Perfil, Treino, permissões): os do servidor e o Saúde do celular, que no iPhone é o Apple Watch. */
export function connectedBrands(providers: ProviderView[] = [], health: { connected: boolean } | undefined, platform: HealthPlatform): { id: BrandId; label: string }[] {
  const list: { id: BrandId; label: string }[] = providers.filter((p) => p.connected).map((p) => ({ id: p.id, label: p.label }));
  if (health?.connected && platform) list.push(platform === 'ios' ? { id: 'apple', label: 'Apple Watch' } : { id: 'healthconnect', label: 'Health Connect' });
  return list;
}

/** Cartões do celular que aparecem em cada sistema (Galaxy Watch só no Android, pelo Health Connect). */
export function phoneHealthCards(platform: HealthPlatform): ('health' | 'galaxy')[] {
  return platform === 'android' ? ['health', 'galaxy'] : ['health'];
}

/** Faixa de marcas do topo: as mais usadas no Brasil primeiro. */
export const BRAND_WALL: { id: BrandId; label: string }[] = [
  { id: 'garmin', label: 'Garmin' },
  { id: 'apple', label: 'Apple Watch' },
  { id: 'galaxy', label: 'Galaxy Watch' },
  { id: 'zepp', label: 'Amazfit' },
  { id: 'coros', label: 'COROS' },
  { id: 'polar', label: 'Polar' },
  { id: 'strava', label: 'Strava' },
  { id: 'healthconnect', label: 'Health Connect' },
];

/** Ordem e ícone de cada tipo de treino nas preferências de envio. */
export const WATCH_KINDS: { id: WatchKind; icon: ComponentProps<typeof MaterialCommunityIcons>['name'] }[] = [
  { id: 'run', icon: 'run-fast' },
  { id: 'bike', icon: 'bike' },
  { id: 'swim', icon: 'swim' },
  { id: 'row', icon: 'rowing' },
  { id: 'strength', icon: 'weight-lifter' },
  { id: 'functional', icon: 'lightning-bolt' },
];

/** Tipos que o relógio recebe: a Zepp só corrida, bike e natação; a COROS só corrida e bike. */
const KINDS: Partial<Record<ProviderView['id'], WatchKind[]>> = { zepp: ['run', 'bike', 'swim'], coros: ['run', 'bike'] };
export const kindsFor = (id: ProviderView['id']) => (KINDS[id] ? WATCH_KINDS.filter((k) => KINDS[id]!.includes(k.id)) : WATCH_KINDS);

/** Liga ou desliga um tipo, sem deixar a lista vazia (sem nenhum tipo, nada iria para o relógio). Mantém a ordem da tela. */
export function toggleKind(kinds: WatchKind[], kind: WatchKind): WatchKind[] {
  const has = kinds.includes(kind);
  if (has && kinds.length === 1) return kinds;
  const next = has ? kinds.filter((k) => k !== kind) : [...kinds, kind];
  return WATCH_KINDS.map((k) => k.id).filter((k) => next.includes(k));
}

/** O primeiro provedor conectado que recebe treino (é nele que as preferências valem). */
export function pushProvider(providers: ProviderView[] = []) {
  return providers.find((p) => p.connected && p.can_push && p.push) ?? null;
}
