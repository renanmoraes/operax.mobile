import { phoneChannels, studentWatchStatus, type StudentWatch } from '../studentWatches';
import { fromHealthConnectSession } from '../health/mapWorkouts';

jest.mock('@/src/shared/api/client', () => ({ api: {} }));
jest.mock('@/src/features/client/dataMode', () => ({ clientDataMode: () => 'demo' }));

const base: StudentWatch = {
  brand: 'bettdow', label: 'BETTDOW', app: 'Fitbeing', models: ['FB055'], watch: { model: 'FB055', channel: 'health_connect' }, last_activity: null,
  channels: [{ id: 'strava', connected: false }, { id: 'apple_health', connected: null }, { id: 'health_connect', connected: null }],
};

describe('relógio informado pelo aluno', () => {
  it('cada celular só oferece o canal que tem', () => {
    expect(phoneChannels(base, 'ios')).toEqual(['strava', 'apple_health']);
    expect(phoneChannels(base, 'android')).toEqual(['strava', 'health_connect']);
    expect(phoneChannels(base, null)).toEqual(['strava']);
  });
  it('só diz que recebeu quando o registro mostra de onde veio', () => {
    expect(studentWatchStatus(base, true)).toBe('test');
    expect(studentWatchStatus({ ...base, last_activity: { started_at: '', identified: false } }, true)).toBe('unidentified');
    expect(studentWatchStatus({ ...base, last_activity: { started_at: '', identified: true } }, true)).toBe('received');
    expect(studentWatchStatus({ ...base, last_activity: { started_at: '', identified: false, app: 'Fitbeing' } }, true)).toBe('viaApp');
  });
  it('permissão desligada ou Strava fora pede para conectar, sem falso sucesso', () => {
    expect(studentWatchStatus({ ...base, last_activity: { started_at: '', identified: false } }, false)).toBe('connect');
    expect(studentWatchStatus({ ...base, watch: { model: null, channel: 'strava' } }, true)).toBe('connect');
    expect(studentWatchStatus({ ...base, watch: { model: null, channel: null } }, true)).toBe('pick');
    expect(studentWatchStatus({ ...base, channels: [] }, true)).toBe('noChannel');
  });
  it('treino do Fitbeing no Health Connect leva o nome do aplicativo, sem inventar o relógio', () => {
    const w = fromHealthConnectSession({ startTime: '2026-12-14T09:00:00Z', endTime: '2026-12-14T09:30:00Z', exerciseType: 56, metadata: { id: 'x', dataOrigin: 'com.watchic.app' } });
    expect(w).toMatchObject({ origin: 'Fitbeing', origin_package: 'com.watchic.app', device: null, distance_meters: null, avg_hr: null });
  });
});
