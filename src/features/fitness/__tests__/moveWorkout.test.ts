import { AxiosError } from 'axios';
import { movedAfter, moveWorkout } from '../fitnessApi';

const mockPost = jest.fn();
jest.mock('@/src/features/client/dataMode', () => ({ clientDataMode: () => 'live' }));
jest.mock('@/src/shared/api/client', () => ({ api: { post: (...a: unknown[]) => mockPost(...a) } }));
const mockStore = { days: { '2026-12-15': ['w1', 'w2'] } as Record<string, string[]>, workouts: { w1: { id: 'w1', schedule: { mode: 'once', starts_on: '2026-12-15', timezone: 'x' } } } as Record<string, unknown>, done: [], week: null, syncedAt: 1 };
jest.mock('../offlineStore', () => ({
  ...jest.requireActual('../offlineStore'),
  updateStore: async (fn: (s: unknown) => unknown) => Object.assign(mockStore, await fn(mockStore)),
}));

const refused = (status: number, message?: string) => new AxiosError('x', 'ERR', undefined, undefined, { status, data: message ? { message } : {} } as never);

describe('moveWorkout', () => {
  beforeEach(() => mockPost.mockReset());

  it('manda o novo dia para a rota do portal', async () => {
    mockPost.mockResolvedValue({ data: { from: '2026-12-15', to: '2026-12-16' } });
    await expect(moveWorkout('w1', '2026-12-16')).resolves.toEqual({ from: '2026-12-15', to: '2026-12-16' });
    expect(mockPost).toHaveBeenCalledWith('/api/public/portal/fitness/workouts/w1/move', { date: '2026-12-16' });
  });

  it('mostra a recusa do servidor como ela veio', async () => {
    mockPost.mockRejectedValue(refused(400, 'Este treino se repete. Peça à sua equipe para mudar o dia.'));
    await expect(moveWorkout('w1', '2026-12-16')).rejects.toThrow('Este treino se repete. Peça à sua equipe para mudar o dia.');
  });

  it('a cópia sem internet passa para o dia novo na hora', async () => {
    mockPost.mockResolvedValue({ data: { from: '2026-12-15', to: '2026-12-16' } });
    await moveWorkout('w1', '2026-12-16');
    expect(mockStore.days).toEqual({ '2026-12-15': ['w2'], '2026-12-16': ['w1'] });
    expect((mockStore.workouts.w1 as { schedule: { starts_on: string } }).schedule.starts_on).toBe('2026-12-16');
  });

  it('sessão vencida, rota ausente ou limite não mostram o texto do servidor', async () => {
    mockPost.mockRejectedValue(refused(404, 'Cannot POST /api/public/portal/fitness/workouts/w1/move'));
    await expect(moveWorkout('w1', '2026-12-16')).rejects.toThrow(/mudar o dia agora/);
    mockPost.mockRejectedValue(refused(429, 'Too Many Requests'));
    await expect(moveWorkout('w1', '2026-12-16')).rejects.toThrow(/mudar o dia agora/);
  });

  it('erro do servidor ou sem internet vira um aviso próprio, sem texto técnico', async () => {
    mockPost.mockRejectedValue(refused(500, 'Internal server error'));
    await expect(moveWorkout('w1', '2026-12-16')).rejects.toThrow(/mudar o dia agora/);
    mockPost.mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'));
    await expect(moveWorkout('w1', '2026-12-16')).rejects.toThrow(/mudar o dia agora/);
  });
});

describe('cópia sem internet das trocas', () => {
  it('conta da origem e voltar a ela desfaz, como o servidor', () => {
    expect(movedAfter(undefined, '2026-12-14', '2026-12-15')).toEqual({ '2026-12-14': '2026-12-15' });
    expect(movedAfter({ '2026-12-14': '2026-12-15' }, '2026-12-15', '2026-12-17')).toEqual({ '2026-12-14': '2026-12-17' });
    expect(movedAfter({ '2026-12-14': '2026-12-15' }, '2026-12-15', '2026-12-14')).toEqual({});
  });
});
