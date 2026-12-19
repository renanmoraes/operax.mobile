import type { ClientBooking } from '@/src/features/client/types';
import type { WeekView } from './types';

/**
 * Marcas de cada dia na faixa da semana (aba Treino e Agenda do aluno). Uma marca por atividade:
 * a cor diz o esporte e a forma diz o estado.
 *
 * - `done`: treino planejado e feito (bolinha cheia).
 * - `planned`: planejado para hoje ou depois, ainda não feito (anel).
 * - `missed`: planejado num dia que passou e não foi feito (anel apagado).
 * - `extra`: feito sem estar no plano, ou além dele (losango).
 * - `booking`: aula ou compromisso agendado (quadradinho; vazio enquanto pendente).
 */
export type MarkState = 'done' | 'planned' | 'missed' | 'extra' | 'booking' | 'bookingPending';
export type MarkSport = 'run' | 'bike' | 'swim' | 'strength' | 'functional' | 'other' | 'agenda';
export type DayMark = { sport: MarkSport; state: MarkState };

/** Cores por esporte: informação, não impacto. Fora do ciano, que é só do botão de ação do fitness. */
export const SPORT_COLORS: Record<MarkSport, string> = {
  run: '#1e6fe0',
  bike: '#d97706',
  swim: '#0f8f86',
  strength: '#7c3aed',
  functional: '#e0335e',
  other: '#64748b',
  agenda: '#0c1222',
};

/** Ordem da legenda. */
export const SPORT_ORDER: MarkSport[] = ['run', 'bike', 'swim', 'strength', 'functional', 'other', 'agenda'];

/** Modalidade da ficha (`run`, `wod`…) ou esporte do treino livre (`walk`, `row`…) para a cor da marca. */
export function sportOf(modality: string | null | undefined): MarkSport {
  switch (modality) {
    case 'run':
    case 'walk':
      return 'run';
    case 'bike':
      return 'bike';
    case 'swim':
      return 'swim';
    case 'strength':
      return 'strength';
    case 'wod':
    case 'hyrox':
    case 'functional':
      return 'functional';
    default:
      return 'other';
  }
}

/** Marcas de treino de um dia, a partir da semana que o servidor manda. */
export function trainingMarks(week: WeekView | undefined, date: string): DayMark[] {
  if (!week) return [];
  const day = week.days.find((d) => d.date === date);
  const doneHere = week.done.filter((e) => e.date === date);
  const prescribed = doneHere.filter((e) => e.kind === 'prescribed');
  const used = new Set<string>();
  const marks: DayMark[] = [];
  for (const it of day?.items ?? []) {
    const hit = prescribed.find((e) => !used.has(e.id) && e.title === it.title);
    if (hit) used.add(hit.id);
    const state: MarkState = hit ? 'done' : date < week.today ? 'missed' : 'planned';
    marks.push({ sport: sportOf(it.modality), state });
  }
  // Feito além do plano (ficha repetida, de outro dia) e treino livre: extra.
  for (const e of doneHere) if (!used.has(e.id)) marks.push({ sport: sportOf(e.modality), state: 'extra' });
  return marks;
}

/** Aulas e compromissos do dia (cancelados e ofertas não contam). */
export function bookingMarks(bookings: ClientBooking[], date: string, dayKeyOf: (iso: string) => string): DayMark[] {
  return bookings
    .filter((b) => dayKeyOf(b.starts_at) === date && (b.status === 'confirmed' || b.status === 'pending' || b.status === 'done'))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .map((b) => ({ sport: 'agenda' as const, state: b.status === 'pending' ? 'bookingPending' : 'booking' }));
}

/** Quantas marcas cabem embaixo do dia; o resto vira "+". */
export const MAX_MARKS = 3;

/** Esportes e estados que aparecem na semana, para a legenda mostrar só o que está na tela. */
export function legendOf(all: DayMark[]): { sports: MarkSport[]; states: ('done' | 'planned' | 'extra' | 'booking')[] } {
  const sports = SPORT_ORDER.filter((s) => s !== 'agenda' && all.some((m) => m.sport === s));
  const has = (st: MarkState[]) => all.some((m) => st.includes(m.state));
  const states = (['done', 'planned', 'extra', 'booking'] as const).filter((s) =>
    s === 'planned' ? has(['planned', 'missed']) : s === 'booking' ? has(['booking', 'bookingPending']) : has([s]),
  );
  return { sports, states };
}
