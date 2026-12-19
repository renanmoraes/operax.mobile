import i18n from '@/src/i18n';
import type { ApiReplyPreview } from '@/src/shared/api/conversations.api';
import { describeReplyPreview, type ReplyPreviewContext } from '../replyPreview';

const t = (key: string, options?: Record<string, unknown>) => i18n.t(`inbox:${key}`, { lng: 'pt', ...options }) as string;
const ctx: ReplyPreviewContext = { contactName: 'Maria Silva', currentUserId: 'u1', teamUserNamesById: new Map([['u2', 'Ana Atendente']]) };

describe('describeReplyPreview: a citação dentro do balão', () => {
  it('texto do cliente: nome do contato e o texto', () => {
    const v = describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'text', text: 'Posso remarcar   para\nquinta?' }, ctx, t);
    expect(v).toMatchObject({ kind: 'text', author: 'Maria Silva', authorTone: 'contact', line: 'Posso remarcar para quinta?', hasText: true });
  });

  it('mensagem minha vira "Você"; de outra pessoa da equipe usa o nome conhecido, senão "Equipe"', () => {
    expect(describeReplyPreview({ id: 'm1', direction: 'outbound', sent_by_user_id: 'u1', text: 'oi' }, ctx, t).author).toBe('Você');
    expect(describeReplyPreview({ id: 'm1', direction: 'outbound', sent_by_user_id: 'u2', text: 'oi' }, ctx, t).author).toBe('Ana Atendente');
    expect(describeReplyPreview({ id: 'm1', direction: 'outbound', sent_by_user_id: 'u9', text: 'oi' }, ctx, t).author).toBe('Equipe');
    expect(describeReplyPreview({ id: 'm1', direction: 'outbound', text: 'oi' }, ctx, t).author).toBe('Equipe');
    expect(describeReplyPreview({ id: 'm1', direction: 'outbound', text: 'oi' }, ctx, t).authorTone).toBe('team');
  });

  it('contato sem nome cai no rótulo do vocabulário', () => {
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', text: 'oi' }, { contactName: '' }, t).author).toBe('Contato');
  });

  it('mídia sem legenda mostra o nome do tipo; com legenda, a legenda', () => {
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'image' }, ctx, t)).toMatchObject({ kind: 'image', line: 'Foto', hasText: false });
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'audio' }, ctx, t)).toMatchObject({ kind: 'audio', line: 'Áudio' });
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'video' }, ctx, t).line).toBe('Vídeo');
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'sticker' }, ctx, t).line).toBe('Figurinha');
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'location' }, ctx, t).line).toBe('Localização');
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'contacts' }, ctx, t).line).toBe('Contato');
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'image', text: 'olha o resultado' }, ctx, t)).toMatchObject({ line: 'olha o resultado', hasText: true });
  });

  it('documento mostra o nome do arquivo', () => {
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'document', filename: 'Exame.pdf', text: 'segue' }, ctx, t).line).toBe('Exame.pdf');
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'document' }, ctx, t).line).toBe('Documento');
  });

  it('tipo vem do mime quando o tipo da mensagem não diz', () => {
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'unknown', media_mime: 'audio/ogg' }, ctx, t).kind).toBe('audio');
  });

  it('texto vazio sem tipo vira "Mensagem"', () => {
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'text', text: '  ' }, ctx, t)).toMatchObject({ kind: 'text', line: 'Mensagem', hasText: false });
  });

  it('miniatura: pega o id da mídia do link da imagem', () => {
    const id = '0a1b2c3d-1111-2222-3333-444455556666';
    const v = describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'image', media_url: `/api/media/${id}/foto.jpg` }, ctx, t);
    expect(v.thumbnailMediaId).toBe(id);
    expect(describeReplyPreview({ id: 'm1', direction: 'inbound', message_type: 'image' }, ctx, t).thumbnailMediaId).toBeNull();
  });

  it('mensagem apagada e mensagem fora do histórico não mostram conteúdo', () => {
    const deleted: ApiReplyPreview = { id: 'm1', direction: 'inbound', message_type: 'deleted', deleted: true, text: null };
    expect(describeReplyPreview(deleted, ctx, t)).toMatchObject({ kind: 'deleted', line: 'Mensagem apagada', thumbnailMediaId: null });
    expect(describeReplyPreview({ id: null, unavailable: true }, ctx, t)).toMatchObject({ kind: 'unavailable', author: 'Mensagem citada', line: 'Não está neste histórico' });
  });

  it('em inglês e espanhol também há texto para tudo', () => {
    for (const lng of ['en', 'es']) {
      const tt = (key: string, options?: Record<string, unknown>) => i18n.t(`inbox:${key}`, { lng, ...options }) as string;
      for (const message_type of ['image', 'audio', 'video', 'sticker', 'document', 'location', 'contacts']) {
        const v = describeReplyPreview({ id: 'm1', direction: 'inbound', message_type }, ctx, tt);
        expect(v.line).not.toMatch(/^reply\./);
        expect(v.line.length).toBeGreaterThan(0);
      }
    }
  });
});
