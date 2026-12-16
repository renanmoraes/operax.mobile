import { bookingMarks, legendOf, sportOf, trainingMarks } from '../weekMarks';
import type { WeekView } from '../types';
import type { ClientBooking } from '@/src/features/client/types';

const item = (id: string, title: string, modality: 'run' | 'strength' | 'wod' | 'bike') => ({ id, title, modality, parts: [] });
const week: WeekView = {
  start: '2026-12-14',
  today: '2026-12-16',
  days: [
    { date: '2026-12-14', planned: 1, done: 0, extra: 1, items: [item('w1', 'Rodagem', 'run')] },
    { date: '2026-12-15', planned: 1, done: 1, extra: 0, items: [item('w2', 'Treino A', 'strength')] },
    { date: '2026-12-16', planned: 2, done: 1, extra: 0, items: [item('w3', 'Treino B', 'strength'), item('w4', 'Tiros', 'run')] },
    { date: '2026-12-17', planned: 1, done: 0, extra: 0, items: [item('w5', 'Pedal', 'bike')] },
    { date: '2026-12-18', planned: 0, done: 0, extra: 0, items: [] },
  ],
  summary: { planned: 5, done: 2, extra: 1, distance_meters: 0, duration_seconds: 0 },
  done: [
    { id: 'r1', date: '2026-12-14', kind: 'free', title: 'Caminhada', modality: 'walk', distance_meters: 3000, duration_seconds: 1800 },
    { id: 'r2', date: '2026-12-15', kind: 'prescribed', title: 'Treino A', modality: 'strength', distance_meters: null, duration_seconds: null },
    { id: 'r3', date: '2026-12-16', kind: 'prescribed', title: 'Treino B', modality: 'strength', distance_meters: null, duration_seconds: null },
    { id: 'r4', date: '2026-12-16', kind: 'prescribed', title: 'Treino B', modality: 'strength', distance_meters: null, duration_seconds: null },
  ],
  next: null,
};

describe('weekMarks', () => {
  it('cor pelo esporte: caminhada com corrida, WOD e Hyrox como funcional, o resto como outros', () => {
    expect(sportOf('walk')).toBe('run');
    expect(sportOf('wod')).toBe('functional');
    expect(sportOf('hyrox')).toBe('functional');
    expect(sportOf('row')).toBe('other');
    expect(sportOf(null)).toBe('other');
  });

  it('dia que passou: planejado não feito apagado; treino livre como extra no esporte dele', () => {
    expect(trainingMarks(week, '2026-12-14')).toEqual([
      { sport: 'run', state: 'missed' },
      { sport: 'run', state: 'extra' },
    ]);
  });

  it('feito pela ficha fica cheio; a mesma ficha feita duas vezes vira extra; o que falta hoje é planejado', () => {
    expect(trainingMarks(week, '2026-12-15')).toEqual([{ sport: 'strength', state: 'done' }]);
    expect(trainingMarks(week, '2026-12-16')).toEqual([
      { sport: 'strength', state: 'done' },
      { sport: 'run', state: 'planned' },
      { sport: 'strength', state: 'extra' },
    ]);
  });

  it('futuro planejado e dia sem nada', () => {
    expect(trainingMarks(week, '2026-12-17')).toEqual([{ sport: 'bike', state: 'planned' }]);
    expect(trainingMarks(week, '2026-12-18')).toEqual([]);
    expect(trainingMarks(undefined, '2026-12-17')).toEqual([]);
  });

  it('agendamentos do dia: pendente vazio, confirmado cheio; cancelado e oferta não entram', () => {
    const b = (id: string, starts_at: string, status: ClientBooking['status']) => ({ id, starts_at, status }) as ClientBooking;
    const list = [b('1', '2026-12-17T10:00', 'confirmed'), b('2', '2026-12-17T08:00', 'pending'), b('3', '2026-12-17T09:00', 'cancelled'), b('4', '2026-12-17T11:00', 'offer'), b('5', '2026-12-18T10:00', 'confirmed')];
    expect(bookingMarks(list, '2026-12-17', (iso) => iso.slice(0, 10)).map((m) => m.state)).toEqual(['bookingPending', 'booking']);
  });

  it('legenda só com o que aparece na semana', () => {
    const all = week.days.flatMap((d) => trainingMarks(week, d.date));
    expect(legendOf(all)).toEqual({ sports: ['run', 'bike', 'strength'], states: ['done', 'planned', 'extra'] });
    expect(legendOf([])).toEqual({ sports: [], states: [] });
  });
});
