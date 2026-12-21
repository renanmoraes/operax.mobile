import React from 'react';
import { SendToWatch } from '../SendToWatchButton';
import { useProviders } from '../connections';
import { appleWatchReady } from '../appleWatch';
import type { FitnessWorkoutView, ProviderView } from '../types';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Renderizador exclusivo do teste, sem tipos no app nativo.
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (node: React.ReactNode) => string };
jest.mock('react-native', () => ({ View: 'div' }));
jest.mock('@/src/design-system/ui', () => ({
  Button: ({ label }: { label: string }) => require('react').createElement('button', null, label), Muted: 'span',
}));
jest.mock('@/src/design-system/BottomSheet', () => ({ BottomSheet: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => visible ? children : null }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('../connections', () => ({ useProviders: jest.fn() }));
jest.mock('../appleWatch', () => ({ appleWatchReady: jest.fn(), appleWorkouts: () => [{}], sendToAppleWatch: jest.fn() }));
jest.mock('@tanstack/react-query', () => ({ useMutation: () => ({}) }));
jest.mock('../sendToWatch', () => ({
  pushTargets: (data: ProviderView[] = []) => data,
  useSendToWatch: () => ({}), watchDate: jest.fn(), sendError: jest.fn(),
}));

const workout = { parts: [], schedule: {} } as unknown as FitnessWorkoutView;
const provider = (id: string) => ({ id, label: id, connected: true }) as ProviderView;
const buttons = () => (renderToStaticMarkup(<SendToWatch workout={workout} />).match(/<button/g) ?? []).length;

describe('ação de enviar ao relógio na ficha', () => {
  beforeEach(() => jest.mocked(appleWatchReady).mockReturnValue(false));
  it('mostra uma ação quando há vários destinos', () => {
    jest.mocked(useProviders).mockReturnValue({ data: [provider('garmin'), provider('coros')] } as ReturnType<typeof useProviders>);
    expect(buttons()).toBe(1);
  });
  it('mantém uma ação com um destino e nenhuma sem destinos', () => {
    jest.mocked(useProviders).mockReturnValue({ data: [provider('garmin')] } as ReturnType<typeof useProviders>);
    expect(buttons()).toBe(1);
    jest.mocked(useProviders).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useProviders>);
    expect(buttons()).toBe(0);
  });
  it('também agrupa Apple Watch e relógio conectado', () => {
    jest.mocked(appleWatchReady).mockReturnValue(true);
    jest.mocked(useProviders).mockReturnValue({ data: [provider('garmin')] } as ReturnType<typeof useProviders>);
    expect(buttons()).toBe(1);
  });
});
