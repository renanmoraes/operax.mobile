import { chooseBar, type BarItem } from '../tabBar';

const all = new Set<BarItem>(['agenda', 'pdv', 'people', 'notifications', 'serviceOrders', 'stock', 'classes', 'checkins', 'summary', 'kanban']);
const only = (...items: BarItem[]) => new Set<BarItem>(items);

describe('barra de baixo da equipe', () => {
  it('oficina: OS, agenda e clientes', () => {
    expect(chooseBar({ available: all, apps: ['service-orders', 'workshop', 'agenda'] })).toEqual(['serviceOrders', 'agenda', 'people']);
  });
  it('loja ou marketplace: PDV e estoque antes da agenda', () => {
    expect(chooseBar({ available: all, apps: ['pos', 'inventory-catalog', 'agenda'] })).toEqual(['pdv', 'stock', 'people']);
  });
  it('academia: agenda, aulas e check-ins', () => {
    expect(chooseBar({ available: all, apps: ['fitness', 'agenda'] })).toEqual(['agenda', 'classes', 'checkins']);
  });
  it('academia que vende: o PDV entra sem configurar nada', () => {
    expect(chooseBar({ available: all, apps: ['fitness', 'pos', 'agenda'] })).toEqual(['agenda', 'pdv', 'classes']);
  });
  it('clínica: agenda e pacientes', () => {
    expect(chooseBar({ available: all, apps: ['agenda'] })).toEqual(['agenda', 'people', 'pdv']);
    expect(chooseBar({ available: only('agenda', 'people', 'notifications'), apps: ['agenda'] })).toEqual(['agenda', 'people', 'notifications']);
  });
  it('só entra o que a pessoa pode abrir', () => {
    expect(chooseBar({ available: only('notifications'), apps: ['pos', 'inventory-catalog'] })).toEqual(['notifications']);
  });
  it('a aba fixada entra no lugar da última', () => {
    expect(chooseBar({ available: all, apps: ['pos', 'inventory-catalog'], pinned: 'summary' })).toEqual(['pdv', 'stock', 'summary']);
    expect(chooseBar({ available: all, apps: ['pos', 'inventory-catalog'], pinned: 'pdv' })).toEqual(['pdv', 'stock', 'people']);
    expect(chooseBar({ available: only('agenda'), apps: [], pinned: 'kanban' })).toEqual(['agenda']);
  });
});
