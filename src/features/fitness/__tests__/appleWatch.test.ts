import { requireOptionalNativeModule } from 'expo';
import { appleWatchReady, appleWorkouts, sendToAppleWatch } from '../appleWatch';
import type { FitnessWorkoutView } from '../types';

jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn() }));
const native = requireOptionalNativeModule as jest.Mock;

const ID = '0b7f2c1e-5a44-4c7b-9d1e-3f2a6b8c9dff';
const view = (parts: FitnessWorkoutView['parts'], targets: NonNullable<FitnessWorkoutView['target_resolutions']>['targets'] = {}) =>
  ({ id: ID, title: 'Corrida por zona', parts, target_resolutions: { method: 'x', targets } }) as FitnessWorkoutView;

describe('treino para o Apple Watch', () => {
  it('aquecimento, repetições e desaquecimento viram as etapas do relógio, com o ritmo do aluno em m/s', () => {
    const [w] = appleWorkouts(
      view(
        [{
          type: 'endurance', name: 'Corrida', sport: 'run',
          steps: [
            { kind: 'warmup', duration_seconds: 600, target: { type: 'hr_zone', min: 1 } },
            { kind: 'repeat', repeats: 5, steps: [{ kind: 'interval', distance_meters: 400, target: { type: 'hr_zone', min: 5 } }, { kind: 'recovery', duration_seconds: 60 }] },
            { kind: 'cooldown', manual: true },
          ],
        }],
        {
          'parts.0.steps.0.target': { status: 'resolved', min: 400, max: 500, unit: 's/km' },
          'parts.0.steps.1.steps.0.target': { status: 'resolved', min: 260, unit: 's/km', open: true },
        },
      ),
    );
    expect(w).toEqual({
      id: ID, name: 'Corrida por zona', sport: 'run',
      warmup: { recovery: false, seconds: 600, alert: { kind: 'speed', min: 2, max: 2.5 } },
      blocks: [{ repeats: 5, steps: [{ recovery: false, meters: 400, alert: { kind: 'speed', min: 1000 / 260, max: 5 } }, { recovery: true, seconds: 60 }] }],
      cooldown: { recovery: false },
    });
  });

  it('ritmo, batimento e potência de um número só ganham folga; o menor nunca passa do maior', () => {
    const [w] = appleWorkouts(
      view([{ type: 'endurance', name: 'Corrida', sport: 'run', steps: [{ kind: 'interval', duration_seconds: 60, target: { type: 'pace', min: 300 } }, { kind: 'interval', duration_seconds: 60, target: { type: 'hr_percent', min: 80 } }] }],
        { 'parts.0.steps.1.target': { status: 'resolved', min: 150, unit: 'bpm' } }),
    );
    const alerts = w.blocks.map((b) => b.steps[0].alert!);
    expect(alerts[0]).toEqual({ kind: 'speed', min: 1000 / 305, max: 1000 / 295 });
    expect(alerts[1]).toEqual({ kind: 'heart_rate', min: 147, max: 153 });
  });

  it('só corrida, bike e remo vão; cada parte tem o próprio código e ritmo por km não vai no remo', () => {
    const out = appleWorkouts(
      view([
        { type: 'free_text', name: 'Obs', text: 'x' },
        { type: 'endurance', name: 'Remo', sport: 'row', steps: [{ kind: 'interval', distance_meters: 500, target: { type: 'pace', min: 120 } }] },
        { type: 'endurance', name: 'Piscina', sport: 'swim', steps: [{ kind: 'interval', distance_meters: 100 }] },
        { type: 'endurance', name: 'Bike', sport: 'bike', steps: [{ kind: 'interval', duration_seconds: 900 }] },
      ]),
    );
    expect(out.map((w) => [w.name, w.sport, w.id.slice(-2)])).toEqual([['Remo', 'row', '00'], ['Bike', 'bike', '02']]);
    expect(out[0].blocks[0].steps[0]).toEqual({ recovery: false, meters: 500 });
    expect(appleWorkouts(view([{ type: 'strength', name: 'A', items: [] }]))).toEqual([]);
  });

  it('sem o módulo (Android, web, versão antiga) não oferece; com ele, resposta desconhecida vira falha', async () => {
    native.mockReturnValue(null);
    expect(appleWatchReady()).toBe(false);
    const send = jest.fn().mockResolvedValueOnce('sent').mockResolvedValueOnce('denied').mockResolvedValueOnce('unsupported');
    native.mockReturnValue({ isSupported: () => true, send });
    expect(appleWatchReady()).toBe(true);
    const w = view([{ type: 'endurance', name: 'Corrida', sport: 'run', steps: [{ kind: 'interval', duration_seconds: 60 }] }]);
    expect([await sendToAppleWatch(w, '2026-12-14'), await sendToAppleWatch(w, '2026-12-14'), await sendToAppleWatch(w, '2026-12-14')]).toEqual(['sent', 'denied', 'failed']);
    expect(JSON.parse(send.mock.calls[0][0])).toMatchObject({ date: '2026-12-14', workouts: [{ sport: 'run', blocks: [{ repeats: 1 }] }] });
  });
});
