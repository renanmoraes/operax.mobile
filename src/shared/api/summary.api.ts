import { api } from './client';

/** Números do dia para o resumo do dono: os mesmos do painel do site. */

export type ConversationsToday = { total_new: number; total_open: number; total_closed: number; active_without_reply: number; sla_compliance_pct: number | null; avg_first_response_seconds: number | null };
export async function getConversationsToday(): Promise<ConversationsToday> {
  const { data } = await api.get('/api/analytics/overview');
  return data as ConversationsToday;
}

export type SalesSummary = { net_total: number; sale_count: number; average_ticket: number };
/** `from` e `to` em ISO: o começo e o fim do dia no aparelho. */
export async function getSalesSummary(from: string, to: string): Promise<SalesSummary> {
  const { data } = await api.get('/api/apps/pos/reports/summary', { params: { from, to } });
  return { net_total: Number(data?.net_total ?? 0), sale_count: Number(data?.sale_count ?? 0), average_ticket: Number(data?.average_ticket ?? 0) };
}
