import i18n from '@/src/i18n';

/**
 * Por que a mensagem não saiu e se vale reenviar, igual à bolha do site (`meta-message-error.ts` no Operax web).
 * O motivo vem no `payload_json` da mensagem: o código e a frase da Meta, ou uma recusa do próprio Operax
 * (vídeo que não coube, contato fora do automático).
 */
export type SendFailure = { label: string; retriable: boolean };

type Payload = Record<string, unknown> | null | undefined;

/** Recusas do Operax em que reenviar não resolve: a bolha mostra o motivo e não oferece o botão. */
const NO_RETRY_REASONS = new Set(['contato_bloqueado', 'contato_fora_do_automatico', 'video_nao_compactado']);

/** Códigos da Meta com frase própria; `true` = reenviar pode dar certo sem mexer em nada antes. */
const META_CODES: Record<number, boolean> = {
  130497: false, 131042: false, 141008: false, 141006: true, 141010: false, 1: true, 131045: false, 133010: false,
  131047: false, 131048: false, 131049: false, 130472: false, 131026: false, 131053: true, 132000: false, 132001: false,
  132015: false, 132016: false, 131000: true, 368: false, 190: false, 100: false, 4: true, 80007: true,
};

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function sendFailure(payload: Payload): SendFailure {
  const t = (key: string) => String(i18n.t(`inbox:failure.${key}` as never));
  const reason = str(payload?.reason);
  const serverText = str(payload?.meta_error_message);
  if (reason) {
    // Recusa do Operax: a frase vem pronta do servidor ("Não deu para compactar o vídeo. Envie um trecho menor.").
    return { label: serverText || t('generic'), retriable: !NO_RETRY_REASONS.has(reason) };
  }
  const raw = payload?.meta_error;
  const code = raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
  if (Number.isFinite(code) && code in META_CODES) return { label: t(`meta${code}`), retriable: META_CODES[code] };
  // Código que a tela não conhece: a frase da Meta é melhor que uma genérica.
  const metaText = serverText || str(payload?.meta_error_type);
  if (metaText) return { label: metaText, retriable: true };
  return { label: t('generic'), retriable: true };
}
