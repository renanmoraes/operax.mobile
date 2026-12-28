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
/** Recusas do Operax com frase própria no idioma da pessoa (a do servidor é em português). */
const KNOWN_REASONS = new Set([...NO_RETRY_REASONS, 'video_compactacao_falhou', 'destino_sem_whatsapp', 'sem_numero_whatsapp']);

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
  // 1. Recusa do Operax que a tela conhece: frase traduzida, e sem Reenviar quando reenviar não resolve.
  if (KNOWN_REASONS.has(reason)) return { label: t(`reason_${reason}`), retriable: !NO_RETRY_REASONS.has(reason) };
  // 2. Código da Meta conhecido. Vem antes do `reason` genérico: o servidor grava `reason: 'delivery_denied'`
  //    junto do 131049, e o que a pessoa precisa saber é o motivo da Meta.
  const raw = payload?.meta_error;
  const code = raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
  if (Number.isFinite(code) && code in META_CODES) return { label: t(`meta${code}`), retriable: META_CODES[code] };
  // 3. O resto: a frase que veio (da Meta ou do servidor) é melhor que uma genérica.
  const text = serverText || str(payload?.meta_error_type);
  if (text) return { label: text, retriable: true };
  return { label: t('generic'), retriable: true };
}
