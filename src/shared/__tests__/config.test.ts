import { resolveApiUrl } from '../config';

describe('endereço da API', () => {
  it('em desenvolvimento usa o que estiver no .env', () => {
    expect(resolveApiUrl('http://192.168.1.20:3000', true)).toBe('http://192.168.1.20:3000');
    expect(resolveApiUrl(undefined, true)).toBe('http://127.0.0.1:3000');
  });
  it('no app publicado, só https', () => {
    expect(resolveApiUrl('https://api.operax.digital/', false)).toBe('https://api.operax.digital');
    expect(resolveApiUrl('http://192.168.1.20:3000', false)).toBe('https://api.operax.digital');
    expect(resolveApiUrl(undefined, false)).toBe('https://api.operax.digital');
  });
  it('o próprio aparelho continua valendo (capturas da loja)', () => {
    expect(resolveApiUrl('http://127.0.0.1:9', false)).toBe('http://127.0.0.1:9');
  });
});
