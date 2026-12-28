import { sendFailure } from '../sendFailure';

jest.mock('@/src/i18n', () => ({ __esModule: true, default: { t: (k: string) => k.replace('inbox:failure.', '') } }));

describe('motivo da mensagem que não saiu', () => {
  it('vídeo que não coube: frase traduzida e sem Reenviar', () => {
    expect(sendFailure({ reason: 'video_nao_compactado', meta_error_message: 'Não deu para compactar o vídeo. Envie um trecho menor.' })).toEqual({ label: 'reason_video_nao_compactado', retriable: false });
  });
  it('compactação que falhou: frase traduzida e com Reenviar', () => {
    expect(sendFailure({ reason: 'video_compactacao_falhou', meta_error_message: 'Falha ao compactar o vídeo.' })).toEqual({ label: 'reason_video_compactacao_falhou', retriable: true });
  });
  it('131049 com reason genérico do servidor: vale o motivo da Meta, sem Reenviar', () => {
    expect(sendFailure({ meta_error: 131049, reason: 'delivery_denied' })).toEqual({ label: 'meta131049', retriable: false });
  });
  it('reason que a tela não conhece usa a frase do servidor', () => {
    expect(sendFailure({ reason: 'outro_motivo', meta_error_message: 'Algo do servidor' })).toEqual({ label: 'Algo do servidor', retriable: true });
  });
  it('contato fora do automático não oferece Reenviar', () => {
    expect(sendFailure({ reason: 'contato_fora_do_automatico' }).retriable).toBe(false);
  });
  it('código conhecido da Meta vira frase própria', () => {
    expect(sendFailure({ meta_error: 131047, meta_error_message: 'Re-engagement message' })).toEqual({ label: 'meta131047', retriable: false });
    expect(sendFailure({ meta_error: '131000' })).toEqual({ label: 'meta131000', retriable: true });
  });
  it('código desconhecido usa a frase da Meta; sem nada, a genérica', () => {
    expect(sendFailure({ meta_error: 999, meta_error_message: 'Something odd' })).toEqual({ label: 'Something odd', retriable: true });
    expect(sendFailure(null)).toEqual({ label: 'generic', retriable: true });
  });
});
