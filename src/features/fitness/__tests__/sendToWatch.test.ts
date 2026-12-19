import { partsFor, pushTargets, sendError, watchDate } from '../sendToWatch';
import type { FitnessWorkoutView, ProviderView } from '../types';

// Domingo, 13/12/2026, perto da meia-noite: o dia é o do aparelho, não o do fuso zero.
const now = new Date(2026, 11, 13, 23, 30);
const base = { starts_on: '2026-12-01', timezone: 'America/Sao_Paulo' };
const p = (over: Partial<ProviderView>): ProviderView => ({ id: 'garmin', label: 'Garmin', state: 'available', connected: false, status: null, last_sync_at: null, last_error: null, imported: 0, ...over });

type Part = FitnessWorkoutView['parts'][number];
const run = { type: 'endurance', name: 'Corrida', sport: 'run', steps: [] } as Part;
const text = { type: 'free_text', name: 'Aviso', text: 'x' } as Part;
const ids = (list: ProviderView[], parts: Part[] = [run]) => pushTargets(list, parts).map((x) => x.id);

describe('enviar o treino para o relógio', () => {
  it('treino de um dia vai no dia dele; se já passou, vai hoje', () => {
    expect(watchDate({ ...base, mode: 'once', starts_on: '2026-12-20' }, now)).toBe('2026-12-20');
    expect(watchDate({ ...base, mode: 'once' }, now)).toBe('2026-12-13');
  });
  it('treino semanal vai no próximo dia marcado, e hoje conta', () => {
    expect(watchDate({ ...base, mode: 'weekly', weekdays: [0, 3] }, now)).toBe('2026-12-13');
    expect(watchDate({ ...base, mode: 'weekly', weekdays: [3] }, now)).toBe('2026-12-16');
    expect(watchDate({ ...base, mode: 'weekly', weekdays: [1], starts_on: '2026-12-22' }, now)).toBe('2026-12-28');
  });
  it('treino diário vai hoje ou no primeiro dia do período', () => {
    expect(watchDate({ ...base, mode: 'daily' }, now)).toBe('2026-12-13');
    expect(watchDate({ ...base, mode: 'daily', starts_on: '2027-01-02' }, now)).toBe('2027-01-02');
  });
  it('só oferece o relógio que recebe treino, conectado ou não', () => {
    expect(ids([p({ id: 'strava', label: 'Strava' }), p({ can_push: true })])).toEqual(['garmin']);
    expect(ids([p({ can_push: true, state: 'soon' })])).toEqual([]);
    expect(pushTargets()).toEqual([]);
  });
  it('a Zepp só aparece depois de conectada: a conexão passa pela folha de consentimento', () => {
    expect(ids([p({ id: 'zepp', label: 'Zepp', can_push: true, needs_consent: true })])).toEqual([]);
    expect(ids([p({ id: 'zepp', label: 'Zepp', can_push: true, needs_consent: true, connected: true })])).toEqual(['zepp']);
  });
  it('Zepp: só treino de corrida, bike ou natação; com um conectado, o outro não aparece para conectar', () => {
    const garmin = p({ can_push: true }), zepp = p({ id: 'zepp', label: 'Zepp (Amazfit)', can_push: true });
    expect(ids([garmin, zepp])).toEqual(['garmin', 'zepp']);
    expect(ids([garmin, { ...zepp, connected: true }])).toEqual(['zepp']);
    expect(ids([garmin, { ...zepp, connected: true }], [text])).toEqual(['garmin']);
    expect(partsFor('zepp', [text, run, { ...run, sport: 'row' } as Part])).toEqual([1]);
    expect(partsFor('garmin', [text, run])).toEqual([0, 1]);
    expect(partsFor('coros', [text, run, { ...run, sport: 'swim' } as Part])).toEqual([1]);
  });
  it('mostra o motivo do servidor quando há um', () => {
    expect(sendError({ response: { data: { message: 'Conecte seu Garmin de novo.' } } })).toBe('Conecte seu Garmin de novo.');
    expect(sendError(new Error('Network Error'))).toBeNull();
  });
});
