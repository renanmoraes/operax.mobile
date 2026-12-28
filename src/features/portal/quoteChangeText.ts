import i18n, { locale } from '@/src/i18n';
import type { PortalQuote, QuoteChange, QuoteHistoryEntry } from '@/src/shared/api/portal.api';
import { centsToMoney } from './format';

const t = (key: string, vars?: Record<string, unknown>) => String(i18n.t(`portal:services.${key}` as never, vars as never));
const amount = (s: { quantity: number; unit: string }) => `${s.quantity.toLocaleString(locale(), { maximumFractionDigits: 4 })} ${s.unit}`;

/** O que mudou na linha, uma frase por mudança, no idioma da pessoa. */
export function changeLines(change: QuoteChange): string[] {
  const { before, after } = change;
  if (!before || !after) {
    const side = after ?? before;
    if (!side) return [t('change.other')];
    const lines = [t(after ? 'change.added' : 'change.removed', { quantity: amount(side), total: centsToMoney(side.total_cents) })];
    if (after?.note) lines.push(t('note', { text: after.note }));
    return lines;
  }
  const lines: string[] = [];
  if (before.description.trim().toLowerCase() !== after.description.trim().toLowerCase()) lines.push(t('change.renamed', { from: before.description }));
  if (before.category && after.category && before.category !== after.category) lines.push(t(`change.category_${after.category}`));
  if (before.quantity !== after.quantity || before.unit !== after.unit) lines.push(t('change.quantity', { from: amount(before), to: amount(after) }));
  if (before.unit_price_cents !== after.unit_price_cents) lines.push(t('change.price', { from: centsToMoney(before.unit_price_cents), to: centsToMoney(after.unit_price_cents) }));
  if (before.discount_cents !== after.discount_cents) lines.push(t('change.discount', { from: centsToMoney(before.discount_cents), to: centsToMoney(after.discount_cents) }));
  if ((before.note ?? '') !== (after.note ?? '')) lines.push(after.note ? t('note', { text: after.note }) : t('change.noteRemoved'));
  if (lines.length) return lines;
  // Servidor antigo não manda a categoria: a frase dele diz o que mudou (troca entre peça e mão de obra),
  // e é melhor que um "Alterado" vazio.
  const detail = change.detail?.trim();
  return [detail ? detail.charAt(0).toUpperCase() + detail.slice(1) : t('change.other')];
}

/**
 * A situação de uma versão. Resposta que a empresa registrou não é "Você aprovou", e versão que ficou pendente
 * num orçamento que já não espera resposta (encerrado, em ajuste) não diz mais "Aguardando sua resposta".
 */
export function versionStatus(entry: Pick<QuoteHistoryEntry, 'status' | 'registered_by_company'>, quoteState?: PortalQuote['state']): string {
  if (entry.registered_by_company) {
    if (entry.status === 'accepted') return t('versionStatus.companyAccepted');
    if (entry.status === 'declined') return t('versionStatus.companyDeclined');
    return t('versionStatus.company');
  }
  if (entry.status === 'pending' && quoteState && quoteState !== 'awaiting') return t('versionStatus.unanswered');
  return t(`versionStatus.${entry.status}`);
}

/** A resposta da versão que está na tela foi registrada pela empresa (por telefone, no balcão), não pelo cliente. */
export function answeredByCompany(quote: Pick<PortalQuote, 'version' | 'history'> | null | undefined): boolean {
  const current = quote?.version?.version_no;
  return current != null && Boolean(quote?.history?.find((v) => v.version_no === current)?.registered_by_company);
}
