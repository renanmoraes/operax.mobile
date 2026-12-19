import { guideSteps, paceVsTarget, stepCue, targetText } from '../coach';
import { partLines } from '../parts';
import type { FitnessPart, FitnessTargetResolutions } from '../types';

// Teste de 3 km em 15:20: os números são os que o servidor manda para este aluno.
const part: FitnessPart = {
  type: 'endurance',
  name: 'Corrida',
  sport: 'run',
  steps: [
    { kind: 'warmup', duration_seconds: 600, target: { type: 'hr_zone', min: 2 } },
    { kind: 'repeat', repeats: 2, steps: [{ kind: 'interval', distance_meters: 400, target: { type: 'hr_zone', min: 5 } }, { kind: 'recovery', duration_seconds: 60 }] },
    { kind: 'interval', duration_seconds: 300, target: { type: 'hr_zone', min: 2, max: 3 } },
  ],
};
const r: FitnessTargetResolutions = {
  method: 'operax-relative-v1',
  targets: {
    'parts.1.steps.0.target': { status: 'resolved', min: 352.49, max: 403.51, unit: 's/km' },
    'parts.1.steps.1.steps.0.target': { status: 'resolved', min: 266.67, unit: 's/km', open: true },
    'parts.1.steps.2.target': { status: 'unavailable', reason: 'missing_metric', message: 'Falta o teste.' },
  },
};

describe('zona com o número do aluno', () => {
  it('a ficha mostra zona, ritmo e esteira; sem número, só a zona', () => {
    expect(partLines(part, [], 1, r)).toEqual([
      'Aquecimento: 10 min · Z2 · 5:52 a 6:44/km · esteira 8,9 a 10,2 km/h',
      expect.stringContaining('Z5 · 4:27/km ou mais rápido · esteira 13,5 km/h ou mais'),
      expect.stringMatching(/5 min · Z2 a Z3$/),
    ]);
  });
  it('a gravação acha o alvo de cada volta, e na esteira mostra a velocidade', () => {
    const s = guideSteps(part, 1, r);
    expect(s).toHaveLength(6);
    expect(targetText(s[0].target, s[0].goal)).toBe('Z2 · 5:52 a 6:44/km');
    expect(targetText(s[0].target, s[0].goal, true)).toBe('Z2 · 8,9 a 10,2 km/h');
    expect(s[3].goal).toEqual(s[1].goal);
    expect(targetText(s[3].target, s[3].goal, true)).toBe('Z5 · 13,5 km/h ou mais');
  });
  it('avisa o ritmo contra a zona; na Z5 não existe rápido demais', () => {
    const [z2, z5] = guideSteps(part, 1, r);
    expect(paceVsTarget(380, z2.target, z2.goal)).toBe('ok');
    expect(paceVsTarget(330, z2.target, z2.goal)).toBe('fast');
    expect(paceVsTarget(430, z2.target, z2.goal)).toBe('slow');
    expect(paceVsTarget(200, z5.target, z5.goal)).toBe('ok');
    expect(paceVsTarget(290, z5.target, z5.goal)).toBe('slow');
  });
  it('fala a zona; o ritmo só fora da esteira', () => {
    const [z2] = guideSteps(part, 1, r);
    expect(stepCue(z2)).toBe('Agora: aquecimento, 10 minutos. Zona 2. Ritmo entre 5 minutos e 52 segundos e 6 minutos e 44 segundos por quilômetro.');
    expect(stepCue(z2, true)).toBe('Agora: aquecimento, 10 minutos. Zona 2.');
  });
});
