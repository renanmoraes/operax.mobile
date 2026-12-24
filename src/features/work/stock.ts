import { parseDecimal } from '@/src/shared/format/parseDecimal';

/** Contagem: diferença entre o que a pessoa contou e o saldo do sistema, já virando ajuste. */
export function countAdjustment(onHand: string | number, counted: number): { type: 'adjustment_in' | 'adjustment_out'; quantity: number } | null {
  const current = Number(onHand);
  if (!Number.isFinite(current) || !Number.isFinite(counted) || counted < 0) return null;
  const diff = Math.round((counted - current) * 1000) / 1000;
  if (diff === 0) return null;
  return diff > 0 ? { type: 'adjustment_in', quantity: diff } : { type: 'adjustment_out', quantity: -diff };
}

/** "12,5" → 12.5 e "1.000" → 1000 (em inglês, "1,000"); nulo se não é número ou tem mais de 3 casas. */
export function qtyFromInput(raw: string, decimalSep: ',' | '.' = ','): number | null {
  const n = parseDecimal(raw, decimalSep);
  if (n === null || n < 0 || Math.round(n * 1000) !== n * 1000) return null;
  return n;
}
