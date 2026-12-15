import type { Message } from '@/src/mocks/data';
import { isNearBottom, newInboundAfter } from '../followLatest';

const msg = (id: string, direction: 'in' | 'out', extra: Partial<Message> = {}) => ({ id, direction, ...extra }) as Message;

describe('isNearBottom', () => {
  it('perto do fim conta como no fim', () => {
    expect(isNearBottom({ contentOffset: { y: 900 }, layoutMeasurement: { height: 500 }, contentSize: { height: 1450 } })).toBe(true);
  });
  it('lendo lá em cima não está no fim', () => {
    expect(isNearBottom({ contentOffset: { y: 100 }, layoutMeasurement: { height: 500 }, contentSize: { height: 1450 } })).toBe(false);
  });
});

describe('newInboundAfter', () => {
  const thread = [msg('a', 'in'), msg('b', 'out'), msg('c', 'in'), msg('d', 'out'), msg('e', 'in', { otherConversation: true } as Partial<Message>)];
  it('conta só as do contato depois da última vista, sem as de outra conversa', () => {
    expect(newInboundAfter(thread, 'b')).toEqual({ count: 1, firstId: 'c' });
  });
  it('sem marca (está no fim) não conta nada', () => {
    expect(newInboundAfter(thread, null)).toEqual({ count: 0, firstId: null });
  });
  it('marca fora da página não inventa número', () => {
    expect(newInboundAfter(thread, 'zz')).toEqual({ count: 0, firstId: null });
  });
});
