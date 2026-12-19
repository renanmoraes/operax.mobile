import type { Message } from '@/src/mocks/data';

/** Até esta distância do fim (em pontos) a pessoa ainda está "lendo o fim": mensagem nova desce sozinha. */
export const NEAR_BOTTOM = 120;

export function isNearBottom(e: { contentOffset: { y: number }; layoutMeasurement: { height: number }; contentSize: { height: number } }): boolean {
  return e.contentSize.height - (e.contentOffset.y + e.layoutMeasurement.height) <= NEAR_BOTTOM;
}

/**
 * Mensagens do contato que chegaram depois que a pessoa saiu do fim da conversa para ler as antigas.
 * `lastSeenId` é a última mensagem da conversa no momento em que ela saiu do fim. Se essa mensagem não está mais na
 * página (a releitura trouxe outra janela), não há como contar com certeza: devolve zero.
 */
export function newInboundAfter(thread: Message[], lastSeenId: string | null): { count: number; firstId: string | null } {
  if (!lastSeenId) return { count: 0, firstId: null };
  const at = thread.findIndex((m) => m.id === lastSeenId);
  if (at < 0) return { count: 0, firstId: null };
  const fresh = thread.slice(at + 1).filter((m) => m.direction === 'in' && !m.otherConversation);
  return { count: fresh.length, firstId: fresh[0]?.id ?? null };
}
