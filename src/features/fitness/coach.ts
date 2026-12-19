import { goalAt, goalText, treadmillText, zoneText, type Goal } from './targets';
import type { FitnessEnduranceStep, FitnessPart, FitnessTargetResolutions } from './types';
import i18n, { locale } from '@/src/i18n';

/**
 * O treino do professor guiando a gravação: as etapas da ficha (aquecimento, tiros, recuperação…) viram
 * uma fila que avança sozinha pelo tempo ou pela distância, e as frases que o app fala em voz alta.
 * Tudo puro, para testar sem aparelho.
 */

export type StepTarget = NonNullable<FitnessEnduranceStep['target']>;
export type GuideStep = {
  kind: FitnessEnduranceStep['kind'];
  seconds?: number;
  meters?: number;
  target?: StepTarget;
  /** O alvo com o número do aluno, quando o servidor calculou. */
  goal?: Goal;
  /** Dentro de um bloco "5 vezes": qual volta é esta. */
  round?: { n: number; of: number };
};

/** Nome da etapa no idioma atual (as mesmas palavras da ficha). */
const kind = (k: GuideStep['kind']) => i18n.t(`fitness:step.${k}`);

/** Etapas da parte de resistência, com os blocos repetidos já abertos ("Tiro 2 de 5"). */
export function guideSteps(part: FitnessPart | undefined, partIndex = 0, resolutions?: FitnessTargetResolutions): GuideStep[] {
  if (!part || part.type !== 'endurance') return [];
  const one = (s: FitnessEnduranceStep, path: string, round?: GuideStep['round']): GuideStep => ({
    kind: s.kind,
    ...(s.duration_seconds ? { seconds: s.duration_seconds } : {}),
    ...(s.distance_meters ? { meters: s.distance_meters } : {}),
    ...(s.target ? { target: s.target } : {}),
    ...(goalAt(resolutions, partIndex, path) ? { goal: goalAt(resolutions, partIndex, path) } : {}),
    ...(round ? { round } : {}),
  });
  return part.steps.flatMap((s, at) =>
    s.kind === 'repeat' ? Array.from({ length: s.repeats }, (_, i) => s.steps.map((c, j) => one(c, `${at}.steps.${j}`, { n: i + 1, of: s.repeats }))).flat() : [one(s, String(at))],
  );
}

/** Quanto falta da etapa, dado o tempo e a distância feitos desde que ela começou. Etapa sem medida espera a pessoa tocar em "Próxima". */
export function stepProgress(step: GuideStep, doneSeconds: number, doneMeters: number): { done: boolean; fraction: number; leftSeconds?: number; leftMeters?: number } {
  if (step.meters) {
    const left = step.meters - doneMeters;
    return { done: left <= 0, fraction: Math.min(1, Math.max(0, doneMeters / step.meters)), leftMeters: Math.max(0, Math.round(left)) };
  }
  if (step.seconds) {
    const left = step.seconds - doneSeconds;
    return { done: left <= 0, fraction: Math.min(1, Math.max(0, doneSeconds / step.seconds)), leftSeconds: Math.max(0, Math.round(left)) };
  }
  return { done: false, fraction: 0 };
}

const meters = (m: number) => (m >= 1000 ? `${new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(m / 1000)} km` : `${m} m`);
const clock = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${String(s % 60).padStart(2, '0')} s` : ''}` : `${s} s`);
const pace = (s: number) => `${Math.floor(s / 60)}'${String(Math.round(s % 60)).padStart(2, '0')}"`;

/** "Tiro 400 m", "Aquecimento 10 min", "Recuperação livre". */
export function stepTitle(step: GuideStep): string {
  const size = step.meters ? meters(step.meters) : step.seconds ? clock(step.seconds) : i18n.t('fitness:coach.free');
  return `${kind(step.kind)} ${size}`;
}

/** Alvo do professor em texto curto, com o número do aluno quando existe; na esteira, a velocidade. */
export function targetText(t: StepTarget | undefined, goal?: Goal, treadmill = false): string | null {
  if (!t) return null;
  if (goal) return [zoneText(t), (treadmill ? treadmillText(goal) : null) ?? goalText(goal)].filter(Boolean).join(' · ');
  const range = (f: (n: number) => string) => (t.max != null && t.max !== t.min ? i18n.t('fitness:coach.range', { a: f(t.min), b: f(t.max) }) : f(t.min));
  return i18n.t(`fitness:coach.target.${t.type}`, { range: range(t.type === 'pace' ? pace : String) });
}

/** Limites de ritmo da etapa, em s/km: o fixo do professor ou o que saiu da zona do aluno. Na Z5 não há ritmo rápido demais. */
function paceLimits(t: StepTarget | undefined, goal?: Goal): { lo: number; hi: number } | null {
  if (goal?.unit === 's/km') return { lo: goal.open ? 0 : goal.min, hi: goal.max ?? goal.min };
  if (t?.type !== 'pace') return null;
  return { lo: Math.min(t.min, t.max ?? t.min), hi: Math.max(t.min, t.max ?? t.min) };
}

/** Ritmo atual contra o alvo de ritmo (só alvo em min/km). */
export function paceVsTarget(secPerKm: number | null, t: StepTarget | undefined, goal?: Goal): 'fast' | 'ok' | 'slow' | null {
  const limits = paceLimits(t, goal);
  if (secPerKm == null || !limits) return null;
  const { lo, hi } = limits;
  // Folga de 3 s/km: o GPS oscila e ninguém corre no segundo exato.
  if (secPerKm < lo - 3) return 'fast';
  if (secPerKm > hi + 3) return 'slow';
  return 'ok';
}

// ---------- frases faladas ----------

/** "5 minutos e 12 segundos", "45 segundos", "1 hora e 3 minutos". */
export function spokenDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const unit = (count: number, u: 'hour' | 'minute' | 'second') => i18n.t(`fitness:coach.say.${u}`, { count });
  const parts = h ? [unit(h, 'hour'), m ? unit(m, 'minute') : null] : [m ? unit(m, 'minute') : null, sec || !m ? unit(sec, 'second') : null];
  return parts.filter(Boolean).join(i18n.t('fitness:coach.say.and'));
}

const spokenMeters = (m: number) =>
  m >= 1000 ? i18n.t('fitness:coach.say.kmDistance', { value: (m / 1000).toFixed(m % 1000 ? 1 : 0).replace('.', i18n.t('fitness:coach.say.comma')) }) : i18n.t('fitness:coach.say.meters', { count: m });

/** Aviso de cada quilômetro (corrida/caminhada) ou a cada 5 km (bike). */
export function kmCue(km: number, splitSeconds: number, avgSecPerKm: number | null, kmh?: number): string {
  if (kmh != null) return i18n.t('fitness:coach.say.kmBike', { km, kmh: Math.round(kmh) });
  const avg = avgSecPerKm ? i18n.t('fitness:coach.say.avg', { pace: spokenDuration(avgSecPerKm) }) : '';
  return i18n.t('fitness:coach.say.km', { km, split: spokenDuration(splitSeconds) }) + avg;
}

/** Aviso ao entrar numa etapa do treino do professor. */
export function stepCue(step: GuideStep, treadmill = false): string {
  const size = step.meters ? spokenMeters(step.meters) : step.seconds ? spokenDuration(step.seconds) : i18n.t('fitness:coach.say.untimed');
  const round = step.round && step.kind === 'interval' ? i18n.t('fitness:coach.say.round', { n: step.round.n, of: step.round.of }) : '';
  const limits = paceLimits(step.target, step.goal);
  const zone = step.target?.type === 'hr_zone' ? i18n.t('fitness:coach.say.zone', { zone: step.target.max != null && step.target.max > step.target.min ? i18n.t('fitness:coach.range', { a: step.target.min, b: step.target.max }) : step.target.min }) : '';
  // Na esteira a pessoa regula a velocidade, que aparece na tela; ritmo falado só confunde.
  const t = zone + (limits && limits.lo > 0 && !treadmill ? i18n.t('fitness:coach.say.paceRange', { a: spokenDuration(limits.lo), b: spokenDuration(limits.hi) }) : '');
  return i18n.t('fitness:coach.say.now', { step: kind(step.kind).toLowerCase(), round, size, target: t });
}
