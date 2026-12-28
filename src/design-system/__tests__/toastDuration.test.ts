import { toastDuration } from '../toastDuration';

describe('tempo do aviso na tela', () => {
  it('frase curta fica o mínimo pedido', () => {
    expect(toastDuration('Enviado', 'success', 2200)).toBe(2200);
  });
  it('frase longa ganha tempo de leitura', () => {
    const msg = 'Vídeo recebido. Ele sai assim que for compactado, depois das próximas mensagens.';
    expect(toastDuration(msg, 'success', 2200)).toBe(1200 + msg.length * 60);
  });
  it('erro fica pelo menos 4 s e nada passa de 8 s', () => {
    expect(toastDuration('Falhou', 'error', 2200)).toBe(4000);
    expect(toastDuration('x'.repeat(400), 'error', 2200)).toBe(8000);
  });
});
