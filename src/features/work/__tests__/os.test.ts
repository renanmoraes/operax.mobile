import { blockingItems, isEvidenceItem, nextStatuses } from '../os';

const all = () => true;

describe('OS no celular', () => {
  it('sem permissão de mudar etapa, não mostra nenhuma', () => {
    expect(nextStatuses('in_progress', () => false)).toEqual([]);
  });
  it('cancelar e reabrir pedem a permissão própria', () => {
    const can = (p: string) => p === 'service_orders:transition';
    expect(nextStatuses('assigned', can)).toEqual(['in_progress', 'on_hold']);
    expect(nextStatuses('assigned', all)).toContain('cancelled');
    expect(nextStatuses('completed', can)).toEqual(['accepted']);
  });
  it('arquivada não vai para lugar nenhum', () => {
    expect(nextStatuses('archived', all)).toEqual([]);
  });
  it('item obrigatório aberto trava só a conclusão', () => {
    const items = [
      { id: '1', title: 'Foto', item_type: 'photo', is_required: true, required_for_status: null, status: 'pending', position: 0 },
      { id: '2', title: 'Ok', item_type: 'boolean', is_required: true, required_for_status: null, status: 'completed', position: 1 },
      { id: '3', title: 'Antes', item_type: 'boolean', is_required: true, required_for_status: 'in_progress' as const, status: 'pending', position: 2 },
    ];
    expect(blockingItems(items, 'completed').map((i) => i.id)).toEqual(['1', '3']);
    expect(blockingItems(items, 'in_progress')).toEqual([]);
    expect(isEvidenceItem(items[0])).toBe(true);
    expect(isEvidenceItem(items[1])).toBe(false);
  });
});
