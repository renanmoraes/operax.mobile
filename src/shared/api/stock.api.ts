import { api } from './client';

/** Estoque pela equipe: saldo por local e ajuste de contagem (as mesmas rotas do site). */

export type StockBalance = {
  id: string;
  variant_id: string;
  location_id: string;
  lot_id: string | null;
  item_name: string;
  sku: string;
  barcode: string | null;
  location_name: string;
  lot_code: string | null;
  on_hand_quantity: string;
  reserved_quantity: string;
  available_quantity: string;
};
/** Busca por nome, SKU, código de barras ou QR da variação. */
export async function searchBalances(q: string): Promise<StockBalance[]> {
  const { data } = await api.get('/api/apps/inventory-catalog/balances', { params: { q, page: 1, page_size: 50 } });
  return Array.isArray(data?.rows) ? (data.rows as StockBalance[]) : [];
}
/** Lança a diferença da contagem como ajuste de entrada ou de saída. */
export async function postCountAdjustment(input: { balance: StockBalance; movement: { type: 'adjustment_in' | 'adjustment_out'; quantity: number }; idempotencyKey: string }): Promise<void> {
  const { balance: b, movement: m } = input;
  await api.post('/api/apps/inventory-catalog/movements', {
    movement_type: m.type,
    variant_id: b.variant_id,
    quantity: m.quantity,
    ...(m.type === 'adjustment_in' ? { destination_location_id: b.location_id } : { source_location_id: b.location_id }),
    ...(b.lot_code ? { lot_code: b.lot_code } : {}),
    reason_code: 'count',
    reason_text: 'Contagem pelo app',
    source_type: 'mobile_count',
    source_event_key: input.idempotencyKey,
  });
}
