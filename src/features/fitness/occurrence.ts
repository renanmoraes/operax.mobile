import { addDaysKey } from '@/src/features/agenda/wallClock';
import type { FitnessSchedule } from './types';

const dow = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
const mondayOf = (day: string) => addDaysKey(day, -((dow(day) + 6) % 7));
const inPeriod = (s: FitnessSchedule, day: string) => day >= s.starts_on && (!s.ends_on || day <= s.ends_on);

/** Mesma regra do servidor (`workoutApplies`): o treino vale neste dia, contando as trocas que o aluno fez. */
export function occursOn(s: FitnessSchedule, day: string): boolean {
  const moved = s.mode === 'once' ? undefined : s.moved;
  if (moved && Object.values(moved).includes(day)) return inPeriod(s, day);
  if (moved?.[day]) return false;
  if (!inPeriod(s, day)) return false;
  if (s.week_parity) {
    const weeks = Math.round((Date.parse(`${mondayOf(day)}T12:00:00Z`) - Date.parse(`${mondayOf(s.starts_on)}T12:00:00Z`)) / (7 * 86400000));
    if ((weeks % 2 === 0) !== (s.week_parity === 'a')) return false;
  }
  return s.mode === 'daily' || (s.mode === 'once' ? day === s.starts_on : (s.weekdays ?? []).includes(dow(day)));
}

/** Próximo dia do treino a partir de `from` (ele conta), olhando até `span` dias; null se não houver. */
export function nextOccurrence(s: FitnessSchedule, from: string, span = 60): string | null {
  for (let i = 0; i <= span; i++) {
    const day = addDaysKey(from, i);
    if (occursOn(s, day)) return day;
  }
  return null;
}
