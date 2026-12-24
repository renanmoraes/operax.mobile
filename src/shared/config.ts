const PRODUCTION_API = 'https://api.operax.digital';

/**
 * Endereço da API. Em desenvolvimento, o servidor local; no app gerado (build ou atualização
 * pelo EAS Update) sem a variável definida, a API de produção — nunca o endereço local.
 * Fora do desenvolvimento só vale https (ou o próprio aparelho, usado nas capturas da loja): uma atualização
 * publicada com o `.env` de casa não pode mandar senha em texto puro para um IP da rede.
 */
export function resolveApiUrl(env: string | undefined, dev: boolean): string {
  const url = env?.trim().replace(/\/$/, '');
  if (!url) return dev ? 'http://127.0.0.1:3000' : PRODUCTION_API;
  if (dev || /^https:\/\//i.test(url) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(url)) return url;
  return PRODUCTION_API;
}

export const API_URL = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL, __DEV__);

export const MOBILE_CLIENT_HEADER = 'operax-mobile';

/** Demo mock só se EXPO_PUBLIC_ALLOW_MOCK=1 */
export const ALLOW_MOCK = process.env.EXPO_PUBLIC_ALLOW_MOCK === '1';

/** Endereço do app web do Operax: a carteirinha leva o QR para a página pública de conferência dele. */
export const WEB_APP_URL = (process.env.EXPO_PUBLIC_WEB_URL || 'https://app.operax.digital').replace(/\/$/, '');
