import { autoSyncHealth } from '../useHealth';
import { setFitnessOwner } from '../../owner';
import { readRecentWorkouts, requestHealthAccess } from '../healthStore';
import { sendHealthWorkouts } from '../../fitnessApi';
import type { HealthWorkout } from '../mapWorkouts';

const mockKv = new Map<string, unknown>();
jest.mock('@/src/shared/db/localDb', () => ({
  kvGet: async (k: string) => mockKv.get(k) ?? null,
  kvSet: async (k: string, v: unknown) => { mockKv.set(k, v); },
}));
jest.mock('../healthStore', () => ({ readRecentWorkouts: jest.fn(), requestHealthAccess: jest.fn(), getHealthAvailability: jest.fn() }));
jest.mock('../../fitnessApi', () => ({ sendHealthWorkouts: jest.fn() }));

const read = readRecentWorkouts as jest.Mock;
const send = sendHealthWorkouts as jest.Mock;
const NOW = Date.parse('2026-12-14T12:00:00.000Z');
const MIN = 60_000;
// Cada teste com uma conta própria: o intervalo entre tentativas fica em memória.
let n = 0;
let who = '';
let STATE = '';
const run: HealthWorkout = {
  source: 'apple_health', external_id: 'w1', sport: 'Corrida', sport_key: 'running', started_at: '2026-12-14T09:00:00.000Z',
  duration_seconds: 1800, distance_meters: 5000, energy_kcal: null, avg_hr: null, device: 'Apple Watch',
};
const connected = (minutesAgo: number) => mockKv.set(STATE, { lastSyncAt: new Date(NOW - minutesAgo * 60_000).toISOString(), workouts: [] });

beforeEach(() => {
  mockKv.clear();
  jest.clearAllMocks();
  who = `aluno_${++n}`;
  STATE = `operax_health_connected.${who}`;
  setFitnessOwner(who);
  read.mockResolvedValue([run]);
  send.mockResolvedValue({ imported: 1, matched: 1, ignored: 0, failed: [] });
});

describe('leitura sozinha do Saúde ao abrir o app', () => {
  it('quem conectou tem o treino do relógio enviado sem tocar em nada, e uma vez só', async () => {
    connected(60);
    expect(await autoSyncHealth(NOW)).toMatchObject({ who, sent: true, state: { connected: true, workouts: [run] } });
    expect(send).toHaveBeenCalledWith([run]);
    expect(await autoSyncHealth(NOW + 9 * MIN)).toBeNull();
    expect(read).toHaveBeenCalledTimes(1);
    expect(await autoSyncHealth(NOW + 11 * MIN)).toMatchObject({ sent: false });
    expect(read).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('quem nunca conectou não tem nada lido nem é perguntado', async () => {
    expect(await autoSyncHealth(NOW)).toBeNull();
    expect(read).not.toHaveBeenCalled();
    expect(requestHealthAccess).not.toHaveBeenCalled();
  });
  it('lido há pouco espera; relógio do celular que voltou no tempo lê de novo', async () => {
    connected(3);
    expect(await autoSyncHealth(NOW)).toBeNull();
    expect(read).not.toHaveBeenCalled();
    connected(-120);
    expect(await autoSyncHealth(NOW)).not.toBeNull();
  });
  it('desconectar durante a leitura não religa a conexão nem manda treino', async () => {
    connected(60);
    read.mockImplementation(async () => { mockKv.set(STATE, null); return [run]; });
    expect(await autoSyncHealth(NOW)).toBeNull();
    expect(mockKv.get(STATE)).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
  it('trocar de conta durante a leitura não manda treino para a outra', async () => {
    connected(60);
    read.mockImplementation(async () => { setFitnessOwner('outra'); return [run]; });
    expect(await autoSyncHealth(NOW)).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
  it('trocar de empresa com a leitura da anterior em andamento lê a da nova na hora', async () => {
    connected(60);
    let release = () => {};
    read.mockImplementationOnce(() => new Promise((ok) => { release = () => ok([run]); }));
    const first = autoSyncHealth(NOW);
    await new Promise((ok) => setTimeout(ok, 0));
    setFitnessOwner(`${who}_b`);
    mockKv.set(`operax_health_connected.${who}_b`, { lastSyncAt: null, workouts: [] });
    expect(await autoSyncHealth(NOW)).toMatchObject({ who: `${who}_b`, sent: true });
    release();
    expect(await first).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('leitura que falha não quebra, espera o intervalo e tenta de novo', async () => {
    connected(60);
    read.mockRejectedValueOnce(new Error('sem acesso'));
    expect(await autoSyncHealth(NOW)).toBeNull();
    expect(await autoSyncHealth(NOW + 2 * MIN)).toBeNull();
    expect(read).toHaveBeenCalledTimes(1);
    expect(await autoSyncHealth(NOW + 11 * MIN)).toMatchObject({ sent: true });
  });
  it('servidor fora: o treino fica para a próxima', async () => {
    connected(60);
    send.mockRejectedValueOnce(new Error('fora'));
    expect(await autoSyncHealth(NOW)).toMatchObject({ sent: false });
    expect(await autoSyncHealth(NOW + 11 * MIN)).toMatchObject({ sent: true });
  });
  it('duas aberturas seguidas leem uma vez só', async () => {
    connected(60);
    await Promise.all([autoSyncHealth(NOW), autoSyncHealth(NOW)]);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
