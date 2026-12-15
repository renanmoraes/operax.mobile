import { nextOccurrence, occursOn } from '../occurrence';
import type { FitnessSchedule } from '../types';

// 2026-12-14 é segunda-feira.
const weekly: FitnessSchedule = { mode: 'weekly', starts_on: '2026-12-01', weekdays: [1, 3], timezone: 'America/Sao_Paulo' };

describe('dia do treino no app (mesma regra do servidor)', () => {
  it('segue os dias da semana e o período', () => {
    expect(occursOn(weekly, '2026-12-14')).toBe(true);
    expect(occursOn(weekly, '2026-12-15')).toBe(false);
    expect(occursOn({ ...weekly, ends_on: '2026-12-15' }, '2026-12-16')).toBe(false);
  });
  it('a ocorrência trocada sai do dia da série e vale no dia novo', () => {
    const s = { ...weekly, moved: { '2026-12-14': '2026-12-15' } };
    expect(occursOn(s, '2026-12-14')).toBe(false);
    expect(occursOn(s, '2026-12-15')).toBe(true);
    expect(nextOccurrence(s, '2026-12-14')).toBe('2026-12-15');
  });
  it('semanas alternadas', () => {
    const s = { ...weekly, starts_on: '2026-12-14', week_parity: 'a' as const };
    expect(occursOn(s, '2026-12-14')).toBe(true);
    expect(occursOn(s, '2026-12-21')).toBe(false);
    expect(occursOn(s, '2026-12-28')).toBe(true);
  });
  it('sem dia pela frente devolve null', () => {
    expect(nextOccurrence({ ...weekly, ends_on: '2026-12-10' }, '2026-12-14')).toBeNull();
  });
});
