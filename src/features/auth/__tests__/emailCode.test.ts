import { clearPendingEmailCode, codeFromEmailLink, codeFromText, deliverEmailCode, isEmailCodeLink, pendingEmailCode, waitForEmailCode } from '../emailCode';
import { redirectSystemPath } from '@/app/+native-intent';

const LINK = 'https://app.operax.digital/codigo/entrar#048213';

afterEach(clearPendingEmailCode);

describe('link do e-mail', () => {
  it('lê o código e mantém o zero da frente', () => {
    expect(codeFromEmailLink(LINK)).toBe('048213');
    expect(codeFromEmailLink('operax://codigo/entrar#048213')).toBe('048213');
    expect(codeFromEmailLink('/codigo/entrar#048213')).toBe('048213');
  });

  it.each([
    'https://app.operax.digital/codigo/entrar',
    'https://app.operax.digital/codigo/entrar#12',
    'https://app.operax.digital/codigo/entrar#1234567',
    'https://app.operax.digital/codigo/entrar#12a456',
    'https://app.operax.digital/codigo#123456',
    'https://app.operax.digital.golpe.com/codigo/entrar#123456',
    'http://app.operax.digital/codigo/entrar#123456',
  ])('recusa %s', (url) => expect(codeFromEmailLink(url)).toBeNull());
});

describe('texto copiado', () => {
  it.each([
    ['123456', '123456'],
    [' 123 456 ', '123456'],
    ['048213 é seu código de acesso ao Operax', '048213'],
    ['Código: 048213. De novo: 048213', '048213'],
  ])('%s', (text, code) => expect(codeFromText(text)).toBe(code));

  it.each(['', 'oi', '12345', '11987654321', '123456 ou 654321'])('recusa %s', (text) => expect(codeFromText(text)).toBeNull());
});

describe('abrir o app pelo link', () => {
  it('com a tela do código aberta, preenche e não troca de tela', () => {
    const got: string[] = [];
    const stop = waitForEmailCode((c) => got.push(c));
    expect(redirectSystemPath({ path: LINK, initial: false })).toBeNull();
    expect(got).toEqual(['048213']);
    stop();
  });

  it('recebe a última tela aberta, e quem saiu não recebe mais', () => {
    const a: string[] = [];
    const b: string[] = [];
    const stopA = waitForEmailCode((c) => a.push(c));
    const stopB = waitForEmailCode((c) => b.push(c));
    deliverEmailCode('111111');
    stopB();
    deliverEmailCode('222222');
    stopA();
    expect([a, b]).toEqual([['222222'], ['111111']]);
  });

  it('sem tela esperando, vai para "Seu código" sem levar o número no endereço', () => {
    expect(redirectSystemPath({ path: LINK, initial: true })).toBe('/codigo');
    expect(pendingEmailCode()).toBe('048213');
  });

  it('link de código sem número válido abre o início; os outros links passam intactos', () => {
    expect(isEmailCodeLink('https://app.operax.digital/codigo/entrar#x')).toBe(true);
    expect(redirectSystemPath({ path: 'https://app.operax.digital/codigo/entrar#x', initial: true })).toBe('/');
    expect(redirectSystemPath({ path: 'operax://conversation/1', initial: false })).toBe('operax://conversation/1');
  });
});
