import { api } from './client';

/** Cobrar pela conversa: as mesmas rotas do site (Pagamentos da Operax e Link de pagamento do Financeiro). */

export type PaymentCharge = {
  id: string;
  amount_cents: number;
  description: string | null;
  method: 'pix' | 'card' | string;
  installments: number;
  gross_charged_cents: number;
  status: 'pending' | 'paid' | 'canceled' | 'expired';
  pix_copy_paste: string | null;
  payment_link: string | null;
};
export async function createCharge(input: { amountCents: number; method: 'pix' | 'card'; installments?: number; description?: string; contactId?: string; conversationId: string }): Promise<PaymentCharge> {
  const { data } = await api.post('/api/apps/payments/charges', input);
  return data as PaymentCharge;
}
/** O servidor manda o Pix na conversa (precisa da janela aberta). */
export async function sendChargeToWhatsapp(chargeId: string): Promise<{ queued: boolean }> {
  const { data } = await api.post(`/api/apps/payments/charges/${chargeId}/send-whatsapp`, {});
  return data as { queued: boolean };
}

export type CheckoutMethod = 'pix' | 'boleto' | 'card';
export type CheckoutAccount = { id: string; label: string; provider: string; bank: string; methods: CheckoutMethod[] };
export async function listCheckoutAccounts(): Promise<CheckoutAccount[]> {
  const { data } = await api.get('/api/apps/finance/payment-links/accounts');
  return Array.isArray(data) ? (data as CheckoutAccount[]) : [];
}
export type PaymentLink = { id: string; url: string; description: string; amount_cents: number; due_date: string };
export async function createPaymentLink(input: { contact_id: string; connection_id: string; amount_cents: number; description: string; due_date: string }): Promise<PaymentLink> {
  const { data } = await api.post('/api/apps/finance/payment-links', input);
  return data as PaymentLink;
}
