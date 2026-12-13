import { pushTarget, sendError, watchDate } from '../sendToWatch';
import type { ProviderView } from '../types';

// Domingo, 13/12/2026, perto da meia-noite: o dia é o do aparelho, não o do fuso zero.
const now = new Date(2026, 11, 13, 23, 30);
const base = { starts_on: '2026-12-01', timezone: 'America/Sao_Paulo' };
const p = (over: Partial<ProviderView>): ProviderView => ({ id: 'garmin', label: 'Garmin', state: 'available', connected: false, status: null, last_sync_at: null, last_error: null, imported: 0, ...over });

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
    expect(pushTarget([p({ id: 'strava', label: 'Strava' }), p({ can_push: true })])?.id).toBe('garmin');
    expect(pushTarget([p({ can_push: true, state: 'soon' })])).toBeUndefined();
    expect(pushTarget()).toBeUndefined();
  });
  it('mostra o motivo do servidor quando há um', () => {
    expect(sendError({ response: { data: { message: 'Conecte seu Garmin de novo.' } } })).toBe('Conecte seu Garmin de novo.');
    expect(sendError(new Error('Network Error'))).toBeNull();
  });
});
