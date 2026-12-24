import { countAdjustment, qtyFromInput } from '../stock';

describe('contagem de estoque', () => {
  it('contou mais: entra a diferença', () => {
    expect(countAdjustment('10.000', 12)).toEqual({ type: 'adjustment_in', quantity: 2 });
  });
  it('contou menos: sai a diferença', () => {
    expect(countAdjustment('10', 7.5)).toEqual({ type: 'adjustment_out', quantity: 2.5 });
  });
  it('bateu: nada a lançar', () => {
    expect(countAdjustment('4', 4)).toBeNull();
  });
  it('lê a quantidade digitada', () => {
    expect(qtyFromInput('12,5')).toBe(12.5);
    expect(qtyFromInput('-1')).toBeNull();
    expect(qtyFromInput('abc')).toBeNull();
    expect(qtyFromInput('1.000')).toBe(1000);
    expect(qtyFromInput('1,5', ',')).toBe(1.5);
  });
});
