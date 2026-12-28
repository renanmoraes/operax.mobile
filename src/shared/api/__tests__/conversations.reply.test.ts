import { sendMediaMessage, sendTextMessage } from '../conversations.api';

const mockPost = jest.fn();
jest.mock('../client', () => ({ api: { post: (...a: unknown[]) => mockPost(...a) } }));
jest.mock('../upload', () => ({
  appendUpload: async (form: { append: (k: string, v: unknown) => void }, field: string) => form.append(field, 'ARQUIVO'),
}));

/** FormData que guarda a ordem em que os campos entram (o servidor lê o multipart nessa ordem). */
class OrderedForm {
  parts: [string, unknown][] = [];
  append(k: string, v: unknown) {
    this.parts.push([k, v]);
  }
}

describe('responder citando uma mensagem: o que sai para a API', () => {
  const realFormData = global.FormData;
  beforeEach(() => {
    mockPost.mockReset();
    mockPost.mockResolvedValue({ data: { id: 'novo' } });
    (global as unknown as { FormData: unknown }).FormData = OrderedForm;
  });
  afterAll(() => {
    global.FormData = realFormData;
  });

  it('texto sem citação segue igual ao de antes', async () => {
    await sendTextMessage('cv1', 'oi');
    expect(mockPost).toHaveBeenCalledWith('/api/conversations/cv1/messages', { type: 'text', body: 'oi' });
  });

  it('texto citando manda o id da mensagem escolhida', async () => {
    await sendTextMessage('cv1', 'oi', 'm9');
    expect(mockPost).toHaveBeenCalledWith('/api/conversations/cv1/messages', { type: 'text', body: 'oi', reply_to_message_id: 'm9' });
  });

  it('arquivo citando põe a citação e a legenda ANTES do arquivo', async () => {
    await sendMediaMessage('cv1', { uri: 'file:///a.jpg', name: 'a.jpg', type: 'image/jpeg' }, 'olha', 'm9');
    const form = mockPost.mock.calls[0][1] as OrderedForm;
    expect(form.parts.map(([k]) => k)).toEqual(['reply_to_message_id', 'caption', 'file']);
    expect(form.parts[0][1]).toBe('m9');
  });

  it('arquivo sem citação nem legenda manda só o arquivo', async () => {
    await sendMediaMessage('cv1', { uri: 'file:///a.jpg', name: 'a.jpg', type: 'image/jpeg' });
    const form = mockPost.mock.calls[0][1] as OrderedForm;
    expect(form.parts.map(([k]) => k)).toEqual(['file']);
  });
});

describe('prazo do envio de anexo', () => {
  it('áudio e arquivo pequeno falham logo; vídeo grande ou sem tamanho tem 15 minutos', () => {
    const { mediaTimeoutMs } = jest.requireActual('../conversations.api') as typeof import('../conversations.api');
    expect(mediaTimeoutMs('audio/mp4', 50_000)).toBe(60_000);
    expect(mediaTimeoutMs('image/jpeg', 2 * 1024 * 1024)).toBe(120_000);
    expect(mediaTimeoutMs('video/mp4', 60 * 1024 * 1024)).toBe(15 * 60_000);
    expect(mediaTimeoutMs('video/mp4', null)).toBe(15 * 60_000);
  });
});
