import i18n, { locale } from '@/src/i18n';
import type { QuoteChange, QuoteHistoryEntry } from '@/src/shared/api/portal.api';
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
  if (before.quantity !== after.quantity || before.unit !== after.unit) lines.push(t('change.quantity', { from: amount(before), to: amount(after) }));
  if (before.unit_price_cents !== after.unit_price_cents) lines.push(t('change.price', { from: centsToMoney(before.unit_price_cents), to: centsToMoney(after.unit_price_cents) }));
  if (before.discount_cents !== after.discount_cents) lines.push(t('change.discount', { from: centsToMoney(before.discount_cents), to: centsToMoney(after.discount_cents) }));
  if ((before.note ?? '') !== (after.note ?? '')) lines.push(after.note ? t('note', { text: after.note }) : t('change.noteRemoved'));
  return lines.length ? lines : [t('change.other')];
}

export function versionStatus(entry: Pick<QuoteHistoryEntry, 'status' | 'registered_by_company'>): string {
  return t(`versionStatus.${entry.registered_by_company ? 'company' : entry.status}`);
}
