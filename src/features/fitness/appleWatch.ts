import { requireOptionalNativeModule } from 'expo';
import { goalAt } from './targets';
import type { FitnessEnduranceStep, FitnessPart, FitnessTargetResolutions, FitnessWorkoutView } from './types';

/**
 * Treino do plano no app Exercício do Apple Watch, direto do iPhone (módulo `modules/operax-watch`, WorkoutKit).
 * Não passa pelo servidor e não tem conta para conectar: o iPhone pergunta uma vez se pode.
 * Vai corrida, bike e remo com etapas; os outros tipos o relógio não recebe por aqui.
 */

interface NativeWatch {
  isSupported(): boolean;
  send(json: string): Promise<string>;
}

// Só existe no app do iPhone já com o módulo: no Android, na web e no Expo Go vem nulo.
const native = () => requireOptionalNativeModule<NativeWatch>('OperaxWatch');

export function appleWatchReady(): boolean {
  try {
    return native()?.isSupported() ?? false;
  } catch {
    return false;
  }
}

type Alert = { kind: 'speed' | 'heart_rate' | 'power'; min: number; max: number };
interface WatchStep {
  recovery: boolean;
  seconds?: number;
  meters?: number;
  alert?: Alert;
}
export interface WatchWorkout {
  id: string;
  name: string;
  sport: 'run' | 'bike' | 'row';
  warmup?: WatchStep;
  blocks: { repeats: number; steps: WatchStep[] }[];
  cooldown?: WatchStep;
}

const SPORTS = ['run', 'bike', 'row'] as const;
type Endurance = Extract<FitnessPart, { type: 'endurance' }>;

/** Alvo de um número só ganha folga, senão o relógio avisaria a cada passada. */
const slack = (min: number, max: number, by: number) => (max - min < by * 2 ? { min: (min + max) / 2 - by, max: (min + max) / 2 + by } : { min, max });
const speed = (fast: number, slow: number): Alert => {
  const p = slack(fast, slow, 5);
  return { kind: 'speed', min: 1000 / p.max, max: 1000 / p.min };
};

function alertOf(s: FitnessEnduranceStep, resolutions: FitnessTargetResolutions | undefined, partIndex: number, path: string): Alert | undefined {
  const g = goalAt(resolutions, partIndex, path);
  // Zona sem limite do lado rápido (Z5): o teto é 30% acima, o mesmo que vai para a Garmin.
  if (g?.unit === 's/km') return g.open ? { kind: 'speed', min: 1000 / g.min, max: 1300 / g.min } : speed(g.min, g.max ?? g.min);
  if (g?.unit === 'bpm') return { kind: 'heart_rate', ...slack(g.min, g.max ?? g.min, 3) };
  if (g?.unit === 'W') return { kind: 'power', ...slack(g.min, g.max ?? g.min, 5) };
  if (s.target?.type === 'pace') return speed(s.target.min, s.target.max ?? s.target.min);
  return undefined;
}

/** Cada parte vira um treino no relógio. O número da parte entra no fim do código, para mandar de novo trocar o mesmo treino. */
const partId = (id: string, index: number) => `${id.slice(0, -2)}${((parseInt(id.slice(-2), 16) + index) % 256).toString(16).padStart(2, '0')}`;

/** As partes do treino que o Apple Watch recebe, já no formato do módulo. Vazio quando nenhuma serve. */
export function appleWorkouts(w: Pick<FitnessWorkoutView, 'id' | 'title' | 'parts' | 'target_resolutions'>): WatchWorkout[] {
  return w.parts.flatMap((part, partIndex) => {
    const sport = part.type === 'endurance' ? SPORTS.find((s) => s === part.sport) : undefined;
    if (!sport || part.type !== 'endurance' || !part.steps.length) return [];
    return [{ id: partId(w.id, partIndex), name: w.parts.length > 1 && part.name ? part.name : w.title, sport, ...layout(part, partIndex, w.target_resolutions, sport) }];
  });
}

function layout(part: Endurance, partIndex: number, resolutions: FitnessTargetResolutions | undefined, sport: WatchWorkout['sport']): Pick<WatchWorkout, 'warmup' | 'blocks' | 'cooldown'> {
  const step = (s: FitnessEnduranceStep, path: string): WatchStep => {
    const alert = alertOf(s, resolutions, partIndex, path);
    // Ritmo fixo por quilômetro só vale na corrida: no remo e na bike o número tem outra medida.
    const fits = alert && (alert.kind !== 'speed' || sport === 'run');
    return {
      recovery: s.kind === 'recovery' || s.kind === 'rest',
      ...(s.distance_meters ? { meters: s.distance_meters } : s.duration_seconds ? { seconds: s.duration_seconds } : {}),
      ...(fits ? { alert } : {}),
    };
  };
  const last = part.steps.length - 1;
  const out: Pick<WatchWorkout, 'warmup' | 'blocks' | 'cooldown'> = { blocks: [] };
  part.steps.forEach((s, i) => {
    if (s.kind === 'repeat') out.blocks.push({ repeats: s.repeats, steps: s.steps.map((c, j) => step(c, `${i}.steps.${j}`)) });
    else if (s.kind === 'warmup' && i === 0) out.warmup = step(s, String(i));
    else if (s.kind === 'cooldown' && i === last) out.cooldown = step(s, String(i));
    else out.blocks.push({ repeats: 1, steps: [step(s, String(i))] });
  });
  return out;
}

export type AppleOutcome = 'sent' | 'denied' | 'full' | 'failed';

export async function sendToAppleWatch(w: FitnessWorkoutView, date: string): Promise<AppleOutcome> {
  const result = await native()?.send(JSON.stringify({ date, workouts: appleWorkouts(w) }));
  return result === 'sent' || result === 'denied' || result === 'full' ? result : 'failed';
}
