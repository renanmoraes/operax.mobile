import { activeFilterCount, applyLocalFilter, EMPTY_FILTER, tabLabel, teamParams, uniqueById } from '../filters';
import type { Conversation } from '@/src/mocks/data';

const conv = (id: string, over: Partial<Conversation> = {}): Conversation => ({
  id, contactName: id, contactId: '', lastMessage: '', updatedAt: '10:00', unread: 0, queue: 'Vendas', queueId: 'q1',
  channel: 'whatsapp', segment: 'active', ownership: 'mine', within24h: true, ...over,
});

describe('filtros do atendimento', () => {
  const carla = { id: 'u2', name: 'Carla' };
  const vendas = { id: 'q1', name: 'Vendas' };

  it('pede ao servidor as conversas de toda a equipe', () => {
    expect(teamParams(EMPTY_FILTER, null)).toEqual({ inbox_view: 'active', scope: 'all', sort_by: 'recent' });
  });

  it('manda atendente, fila, não lidas e número para o servidor', () => {
    expect(teamParams({ agent: carla, queue: vendas, unread: true }, 'n1')).toMatchObject({
      scope: 'all', assigned_to: 'u2', queue_id: 'q1', read_state: 'unread', connection_id: 'n1',
    });
  });

  it('filtra Minhas e Fila por fila e não lidas, sem olhar o atendente', () => {
    const items = [conv('a', { unread: 2 }), conv('b'), conv('c', { queueId: 'q2', unread: 1 })];
    expect(applyLocalFilter(items, { agent: carla, queue: vendas, unread: true }).map((c) => c.id)).toEqual(['a']);
    expect(applyLocalFilter(items, { ...EMPTY_FILTER, agent: carla })).toHaveLength(3);
  });

  it('o atendente só conta como filtro na aba Equipe', () => {
    const f = { agent: carla, queue: vendas, unread: false };
    expect(activeFilterCount(f, 'team')).toBe(2);
    expect(activeFilterCount(f, 'mine')).toBe(1);
  });

  it('não repete conversa que veio em duas páginas', () => {
    expect(uniqueById([{ id: 'a' }, { id: 'b' }, { id: 'a' }]).map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('mostra o contador só quando ele existe', () => {
    expect(tabLabel('Equipe', null)).toBe('Equipe');
    expect(tabLabel('Equipe', 0)).toBe('Equipe 0');
    expect(tabLabel('Equipe', 250)).toBe('Equipe 99+');
  });
});
