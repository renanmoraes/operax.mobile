import { AxiosError } from 'axios';
import { moveWorkout } from '../fitnessApi';

const mockPost = jest.fn();
jest.mock('@/src/features/client/dataMode', () => ({ clientDataMode: () => 'live' }));
jest.mock('@/src/shared/api/client', () => ({ api: { post: (...a: unknown[]) => mockPost(...a) } }));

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

  it('erro do servidor ou sem internet vira um aviso próprio, sem texto técnico', async () => {
    mockPost.mockRejectedValue(refused(500, 'Internal server error'));
    await expect(moveWorkout('w1', '2026-12-16')).rejects.toThrow(/mudar o dia agora/);
    mockPost.mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'));
    await expect(moveWorkout('w1', '2026-12-16')).rejects.toThrow(/mudar o dia agora/);
  });
});
