import { connectedBrands, phoneHealthCards, pushProvider, receiveProviders, sendTargets, toggleKind, watchGroups } from '../integrations';
import type { ProviderView } from '../types';

const p = (id: ProviderView['id'], state: ProviderView['state'], connected = false): ProviderView => ({
  id,
  label: id,
  state,
  connected,
  status: connected ? 'connected' : null,
  last_sync_at: null,
  last_error: null,
  imported: 0,
});

describe('integrações de relógio', () => {
  it('Garmin conectada já recebe treino; Coros e Apple Watch ficam em breve', () => {
    const s = sendTargets([p('garmin', 'available', true), p('strava', 'available')]);
    expect(s.map((x) => [x.id, x.state, x.connected])).toEqual([
      ['garmin', 'available', true],
      ['coros', 'soon', false],
      ['apple', 'soon', false],
    ]);
  });

  it('sem Garmin liberada no backend, o envio dela também fica em breve', () => {
    expect(sendTargets([])[0]).toMatchObject({ id: 'garmin', state: 'soon', connected: false });
  });

  it('recebe separa os prontos dos que vêm em breve e tira o Apple Watch, que entra pelo Saúde', () => {
    const r = receiveProviders([p('garmin', 'available'), p('strava', 'available'), p('coros', 'soon'), p('apple', 'soon'), p('zepp', 'soon')]);
    expect(r.ready.map((x) => x.id)).toEqual(['garmin', 'strava']);
    expect(r.soon.map((x) => x.id)).toEqual(['coros', 'zepp']);
  });

  it('relógios num grupo (uma conexão: manda e traz) e o Strava, que só traz, no outro; conectados primeiro', () => {
    const g = watchGroups([p('garmin', 'available', true), p('strava', 'available'), p('polar', 'available'), p('apple', 'soon'), p('coros', 'soon'), p('zepp', 'soon')]);
    expect(g.watches.map((x) => [x.id, x.state, x.connected])).toEqual([
      ['garmin', 'available', true],
      ['polar', 'available', false],
      ['apple', 'soon', false],
      ['coros', 'soon', false],
      ['zepp', 'soon', false],
    ]);
    expect(g.apps.map((x) => x.id)).toEqual(['strava']);
    // Polar conectado sobe para o topo; relógio novo do backend entra no fim.
    const h = watchGroups([p('garmin', 'available'), p('polar', 'available', true), p('suunto' as ProviderView['id'], 'soon')]);
    expect(h.watches.map((x) => x.id)).toEqual(['polar', 'garmin', 'apple', 'coros', 'zepp', 'suunto']);
    expect(h.apps).toEqual([]);
  });

  it('no iPhone, o Apple Watch segue a conexão do Saúde e nunca fica "em breve"', () => {
    const list = [p('garmin', 'available'), p('apple', 'soon'), p('coros', 'soon')];
    expect(watchGroups(list, { connected: true }).watches[0]).toMatchObject({ id: 'apple', state: 'available', connected: true });
    expect(watchGroups(list, { connected: false }).watches.find((x) => x.id === 'apple')).toMatchObject({ state: 'available', connected: false });
    expect(watchGroups(list).watches.find((x) => x.id === 'apple')).toMatchObject({ state: 'soon' });
  });

  it('o resumo do que está ligado inclui o Saúde do celular: Apple Watch no iPhone, Health Connect no Android', () => {
    const list = [p('garmin', 'available', true), p('strava', 'available')];
    expect(connectedBrands(list, { connected: true }, 'ios').map((x) => x.label)).toEqual(['garmin', 'Apple Watch']);
    expect(connectedBrands(list, { connected: true }, 'android').map((x) => x.id)).toEqual(['garmin', 'healthconnect']);
    expect(connectedBrands(list, { connected: false }, 'ios').map((x) => x.id)).toEqual(['garmin']);
    expect(connectedBrands(undefined, undefined, 'ios')).toEqual([]);
  });

  it('Galaxy Watch só aparece no Android', () => {
    expect(phoneHealthCards('android')).toEqual(['health', 'galaxy']);
    expect(phoneHealthCards('ios')).toEqual(['health']);
    expect(phoneHealthCards(null)).toEqual(['health']);
  });

  it('toggleKind liga e desliga na ordem da tela e nunca deixa vazio', () => {
    expect(toggleKind(['run', 'swim'], 'bike')).toEqual(['run', 'bike', 'swim']);
    expect(toggleKind(['run', 'swim'], 'run')).toEqual(['swim']);
    expect(toggleKind(['swim'], 'swim')).toEqual(['swim']);
  });

  it('preferências só valem para provedor conectado que recebe treino', () => {
    const garmin = { ...p('garmin', 'available', true), can_push: true, push: { auto: true, kinds: ['run' as const] } };
    expect(pushProvider([p('strava', 'available', true), garmin])?.id).toBe('garmin');
    expect(pushProvider([{ ...garmin, connected: false }])).toBeNull();
    expect(pushProvider([p('garmin', 'available', true)])).toBeNull();
  });
});
