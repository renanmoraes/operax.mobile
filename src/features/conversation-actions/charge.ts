/**
 * Regras do "Cobrar" da conversa. As mensagens para o cliente saem em português, iguais às do site
 * (`ChargeComposerButton` e `chargeMessage`): quem recebe é o cliente da empresa, não a pessoa que usa o app.
 */

/** "12,50" ou "1.234,5" → centavos; nulo se não é valor. */
export function centsFromInput(raw: string): number | null {
  const clean = raw.replace(/[^\d,.]/g, '');
  if (!clean) return null;
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

export const brl = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

export function pixMessage(c: { gross_charged_cents: number; description: string | null; pix_copy_paste: string | null }): string {
  const oque = c.description ? ` referente a ${c.description}` : '';
  return [`Segue o Pix${oque}: ${brl(c.gross_charged_cents)}.`, 'É só copiar o código abaixo e pagar no app do seu banco:', '', c.pix_copy_paste ?? '', '', 'Pagamento processado pelo Asaas.'].join('\n');
}

export function cardMessage(c: { gross_charged_cents: number; description: string | null; payment_link: string | null; installments: number }): string {
  const oque = c.description ? ` referente a ${c.description}` : '';
  const parcelas = c.installments > 1 ? ` em até ${c.installments}x` : '';
  return [`Segue o link para pagar${oque}: ${brl(c.gross_charged_cents)}${parcelas} no cartão.`, 'É só abrir e concluir o pagamento com segurança:', '', c.payment_link ?? '', '', 'Pagamento processado pelo Asaas.'].join('\n');
}

export function linkMessage(name: string | null | undefined, description: string, cents: number, url: string): string {
  const first = name?.trim().split(/\s+/)[0];
  return `${first ? `Oi, ${first}!` : 'Oi!'} Segue o link para pagar ${description} (${brl(cents)}): ${url}`;
}

/** Vencimento padrão do link: daqui a 3 dias, em "aaaa-mm-dd". */
export function defaultDue(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Qual cobrança a pessoa usa: o link do Financeiro quando a empresa tem conta de checkout; senão o Pix/cartão da Operax. */
export function chargeMode(o: { apps: readonly string[]; can: (p: string) => boolean; accounts: number }): 'link' | 'charge' | null {
  const emit = ['pos:sell', 'members:issue', 'finance:manage', 'finance:settings'].some((p) => o.can(p));
  if (o.apps.includes('finance') && emit && o.accounts > 0) return 'link';
  if (o.apps.includes('payments') && o.can('payments:manage')) return 'charge';
  return null;
}
