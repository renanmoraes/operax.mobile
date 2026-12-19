import { SWIPE_AXIS_LOCK_PX, SWIPE_MAX_PX, SWIPE_TRIGGER_PX, isHorizontalSwipe, isSwipeArmed, swipeOffset } from '../swipeReply';

describe('isHorizontalSwipe: responder ou rolar?', () => {
  it('movimento pequeno ainda não decide', () => {
    expect(isHorizontalSwipe(SWIPE_AXIS_LOCK_PX - 1, 0)).toBe(false);
  });
  it('claramente de lado é responder', () => {
    expect(isHorizontalSwipe(30, 4)).toBe(true);
    expect(isHorizontalSwipe(-30, -4)).toBe(true);
  });
  it('rolagem vertical que escorrega para o lado não vira responder', () => {
    expect(isHorizontalSwipe(12, 30)).toBe(false);
    expect(isHorizontalSwipe(20, 20)).toBe(false);
  });
});

describe('swipeOffset: quanto o balão anda', () => {
  it('mensagem do cliente (à esquerda) anda para a direita e só para ela', () => {
    expect(swipeOffset(40, 1)).toBe(40);
    expect(swipeOffset(-40, 1)).toBe(0);
  });
  it('mensagem da equipe (à direita) anda para a esquerda e só para ela', () => {
    expect(swipeOffset(-40, -1)).toBe(-40);
    expect(swipeOffset(40, -1)).toBe(0);
  });
  it('passado do ponto de disparo o balão resiste e para no máximo', () => {
    const past = swipeOffset(SWIPE_TRIGGER_PX + 20, 1);
    expect(past).toBeGreaterThan(SWIPE_TRIGGER_PX);
    expect(past).toBeLessThan(SWIPE_TRIGGER_PX + 20);
    expect(swipeOffset(500, 1)).toBe(SWIPE_MAX_PX);
    expect(swipeOffset(-500, -1)).toBe(-SWIPE_MAX_PX);
  });
});

describe('isSwipeArmed', () => {
  it('só vale responder a partir do ponto de disparo, para os dois lados', () => {
    expect(isSwipeArmed(SWIPE_TRIGGER_PX - 1)).toBe(false);
    expect(isSwipeArmed(SWIPE_TRIGGER_PX)).toBe(true);
    expect(isSwipeArmed(-SWIPE_TRIGGER_PX)).toBe(true);
    expect(isSwipeArmed(-(SWIPE_TRIGGER_PX - 1))).toBe(false);
  });
});
