/**
 * Arrastar a mensagem para o meio da tela para responder (como no WhatsApp). A conta do gesto fica aqui, sem tela,
 * para ser testada: a mensagem do cliente (à esquerda) anda para a direita, a da equipe (à direita) anda para a esquerda.
 */

/** Quanto o balão precisa andar para o gesto valer como "responder". */
export const SWIPE_TRIGGER_PX = 56;
/** O balão nunca anda mais que isto, por mais que o dedo continue. */
export const SWIPE_MAX_PX = 72;
/** O dedo precisa se mover isto para decidir se o gesto é na horizontal (responder) ou na vertical (rolar). */
export const SWIPE_AXIS_LOCK_PX = 8;

/**
 * O gesto é de lado (responder) só quando o movimento é claramente horizontal. Sem folga, a rolagem vertical, que
 * sempre escorrega um pouco para os lados, viraria "responder" sem querer.
 */
export function isHorizontalSwipe(dx: number, dy: number): boolean {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < SWIPE_AXIS_LOCK_PX) return false;
  return ax > ay * 1.5;
}

/**
 * Quanto o balão anda para o deslocamento `dx` do dedo. `direction` é para onde o gesto vale: `1` para a direita
 * (mensagem do cliente) e `-1` para a esquerda (mensagem da equipe), sempre para o meio da tela. Para o lado
 * contrário não anda. Passado do ponto de disparo o balão resiste e para no máximo.
 */
export function swipeOffset(dx: number, direction: 1 | -1): number {
  const along = dx * direction;
  if (along <= 0) return 0;
  if (along <= SWIPE_TRIGGER_PX) return along * direction;
  return Math.min(SWIPE_MAX_PX, SWIPE_TRIGGER_PX + (along - SWIPE_TRIGGER_PX) * 0.35) * direction;
}

/** O balão andou o bastante: soltar agora responde. */
export function isSwipeArmed(offset: number): boolean {
  return Math.abs(offset) >= SWIPE_TRIGGER_PX;
}
