import i18n, { locale } from '@/src/i18n';
import type { FitnessEnduranceStep, FitnessTargetResolution, FitnessTargetResolutions } from './types';

/** O alvo da etapa com o número do aluno: ritmo na rua, velocidade na esteira, batimentos ou watts. */
type Target = FitnessEnduranceStep['target'];
export type Goal = Extract<FitnessTargetResolution, { status: 'resolved' }>;

export function goalAt(resolutions: FitnessTargetResolutions | undefined, partIndex: number, stepPath: string): Goal | undefined {
  const r = resolutions?.targets[`parts.${partIndex}.steps.${stepPath}.target`];
  return r?.status === 'resolved' ? r : undefined;
}

/** "Z2" ou "Z2 a Z3". */
export function zoneText(t: Target): string | null {
  if (t?.type !== 'hr_zone') return null;
  return t.max != null && t.max > t.min ? i18n.t('fitness:coach.range', { a: `Z${t.min}`, b: `Z${t.max}` }) : `Z${t.min}`;
}

const clock = (s: number) => {
  const r = Math.round(s);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
};
const kmh = (pace: number) => new Intl.NumberFormat(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(3600 / pace);

function between(a: string, b: string | null): string {
  return b && b !== a ? i18n.t('fitness:coach.range', { a, b }) : a;
}

/** Velocidade para regular a esteira; só existe quando o alvo é ritmo por quilômetro. */
export function treadmillText(g: Goal): string | null {
  if (g.unit !== 's/km') return null;
  const speed = `${between(kmh(g.max ?? g.min), kmh(g.min))} km/h`;
  return g.open ? i18n.t('fitness:target.orMore', { value: speed }) : speed;
}

export function goalText(g: Goal): string {
  const pace = g.unit === 's/km' || g.unit === 's/100m';
  const f = pace ? clock : (n: number) => String(Math.round(n));
  const unit = g.unit === 's/km' ? '/km' : g.unit === 's/100m' ? '/100 m' : ` ${g.unit}`;
  const value = `${between(f(g.min), g.max != null ? f(g.max) : null)}${unit}`;
  return g.open ? i18n.t('fitness:target.orFaster', { value }) : value;
}

/** Na lista do treino: "Z2 · 5:52 a 6:44/km · esteira 8,9 a 10,2 km/h". Vazio quando o servidor não mandou o número. */
export function goalLine(t: Target, g: Goal | undefined): string | null {
  if (!g) return null;
  const speed = treadmillText(g);
  return [zoneText(t), goalText(g), speed ? i18n.t('fitness:target.treadmill', { speed }) : null].filter(Boolean).join(' · ');
}
