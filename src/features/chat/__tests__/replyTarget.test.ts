import type { ApiMessage } from '@/src/shared/api/conversations.api';
import { canReplyNow, quotableFrom, quoteRefused } from '../replyTarget';

const base: ApiMessage = {
  id: 'm1',
  conversation_id: 'cv1',
  direction: 'inbound',
  message_type: 'text',
  body_text: 'Posso remarcar para quinta?',
  external_message_id: 'wamid.ABC',
  status: 'delivered',
};

describe('quotableFrom: o que dá para citar numa resposta', () => {
  it('mensagem que já passou pelo WhatsApp vira citação no formato da API', () => {
    expect(quotableFrom(base, 'cv1')).toEqual({
      id: 'm1',
      direction: 'inbound',
      message_type: 'text',
      text: 'Posso remarcar para quinta?',
      media_url: null,
      media_mime: null,
      filename: null,
      sent_by_user_id: null,
    });
  });

  it('sem o id da Meta não dá para citar', () => {
    expect(quotableFrom({ ...base, external_message_id: null }, 'cv1')).toBeUndefined();
    expect(quotableFrom({ ...base, external_message_id: undefined }, 'cv1')).toBeUndefined();
  });

  it('mensagem de outra conversa do contato fica de fora', () => {
    expect(quotableFrom({ ...base, conversation_id: 'outra' }, 'cv1')).toBeUndefined();
  });

  it('apagada, reação, aviso do sistema e mensagem que não saiu ficam de fora', () => {
    expect(quotableFrom({ ...base, deleted_at: '2026-12-18T10:00:00Z' }, 'cv1')).toBeUndefined();
    expect(quotableFrom({ ...base, payload_json: { deleted_placeholder: true } }, 'cv1')).toBeUndefined();
    expect(quotableFrom({ ...base, message_type: 'reaction' }, 'cv1')).toBeUndefined();
    expect(quotableFrom({ ...base, message_type: 'deleted' }, 'cv1')).toBeUndefined();
    expect(quotableFrom({ ...base, payload_json: { system_notice: 'transferida' } }, 'cv1')).toBeUndefined();
    for (const status of ['pending', 'failed', 'cancelled']) expect(quotableFrom({ ...base, status }, 'cv1')).toBeUndefined();
    expect(quotableFrom({ ...base, id: 'optimistic-1' }, 'cv1')).toBeUndefined();
    expect(quotableFrom({ ...base, id: 'local-1' }, 'cv1')).toBeUndefined();
  });

  it('mensagem enviada pela equipe guarda quem enviou e vira outbound', () => {
    const q = quotableFrom({ ...base, direction: 'outbound', sent_by_user_id: 'u1' }, 'cv1');
    expect(q?.direction).toBe('outbound');
    expect(q?.sent_by_user_id).toBe('u1');
  });

  it('só foto e figurinha levam miniatura; vídeo e documento não', () => {
    const image = quotableFrom({ ...base, message_type: 'image', media_url: '/api/media/abc/x.jpg', body_text: 'olha' }, 'cv1');
    expect(image?.media_url).toBe('/api/media/abc/x.jpg');
    const sticker = quotableFrom({ ...base, message_type: 'sticker', media_url: '/api/media/abc/s.webp', body_text: null }, 'cv1');
    expect(sticker?.media_url).toBe('/api/media/abc/s.webp');
    const video = quotableFrom({ ...base, message_type: 'video', media_url: '/api/media/abc/v.mp4' }, 'cv1');
    expect(video?.media_url).toBeNull();
    const doc = quotableFrom({ ...base, message_type: 'document', media_mime: 'application/pdf', media_url: '/api/media/abc/d.pdf', payload_json: { filename: 'Exame.pdf' } }, 'cv1');
    expect(doc?.media_url).toBeNull();
    expect(doc?.filename).toBe('Exame.pdf');
  });

  it('botão e documento do WhatsApp trazem o texto e o nome do arquivo de onde a API os guarda', () => {
    expect(quotableFrom({ ...base, body_text: null, payload_json: { button: { text: 'Confirmar' } } }, 'cv1')?.text).toBe('Confirmar');
    expect(quotableFrom({ ...base, message_type: 'document', payload_json: { document: { filename: 'a.pdf' } } }, 'cv1')?.filename).toBe('a.pdf');
  });

  it('resposta de API antiga (type/body) também serve', () => {
    const q = quotableFrom({ id: 'x', direction: 'outbound', type: 'text', body: 'oi', external_message_id: 'wamid.Z' }, 'cv1');
    expect(q?.text).toBe('oi');
    expect(q?.message_type).toBe('text');
  });
});

describe('canReplyNow: a pessoa pode responder agora?', () => {
  it('só no WhatsApp, com o campo de mensagem liberado', () => {
    expect(canReplyNow({ channel: 'whatsapp', canCompose: true, isHub: false })).toBe(true);
    expect(canReplyNow({ channel: 'whatsapp', canCompose: false, isHub: false })).toBe(false);
    expect(canReplyNow({ channel: 'instagram', canCompose: true, isHub: false })).toBe(false);
    expect(canReplyNow({ channel: 'messenger', canCompose: true, isHub: false })).toBe(false);
    expect(canReplyNow({ channel: 'hub:mercado-livre', canCompose: true, isHub: true })).toBe(false);
    expect(canReplyNow({ channel: null, canCompose: true, isHub: false })).toBe(false);
  });
});

describe('quoteRefused: a falha do envio foi a citação?', () => {
  const failure = (status: number, message?: string) => ({ response: { status, data: { message } } });

  it('vale para as recusas que o servidor dá à citação', () => {
    expect(quoteRefused(failure(404, 'A mensagem escolhida para responder não está nesta conversa.'), 'm1')).toBe(true);
    expect(quoteRefused(failure(400, 'Não dá para responder a uma reação.'), 'm1')).toBe(true);
    expect(quoteRefused(failure(400, 'Essa mensagem ainda não foi entregue ao WhatsApp, então não dá para responder a ela.'), 'm1')).toBe(true);
    expect(quoteRefused(failure(400, 'Mensagem escolhida para responder inválida.'), 'm1')).toBe(true);
  });

  it('outro erro no mesmo envio segue com o aviso normal', () => {
    expect(quoteRefused(failure(400, 'Arquivo muito grande.'), 'm1')).toBe(false);
    expect(quoteRefused(failure(404, 'Conversa não encontrada.'), 'm1')).toBe(false);
    expect(quoteRefused(failure(403, 'Fora das 24 h só dá para responder com texto.'), 'm1')).toBe(false);
    expect(quoteRefused(failure(400), 'm1')).toBe(false);
    expect(quoteRefused(new Error('Network Error'), 'm1')).toBe(false);
    expect(quoteRefused(failure(404, 'A mensagem escolhida para responder não está nesta conversa.'), null)).toBe(false);
  });
});
