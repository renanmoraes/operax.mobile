import { parseDecimal } from '../parseDecimal';

describe('número digitado', () => {
  it('em português, ponto é milhar e vírgula é decimal', () => {
    expect(parseDecimal('1.000')).toBe(1000);
    expect(parseDecimal('1.500')).toBe(1500);
    expect(parseDecimal('1.234,50')).toBe(1234.5);
    expect(parseDecimal('12,5')).toBe(12.5);
    expect(parseDecimal('12.5')).toBe(12.5);
    expect(parseDecimal('80')).toBe(80);
  });
  it('em inglês, o contrário', () => {
    expect(parseDecimal('1,000.50', '.')).toBe(1000.5);
    expect(parseDecimal('1,000', '.')).toBe(1000);
    expect(parseDecimal('12,5', '.')).toBe(12.5);
  });
  it('recusa o que não dá para ler sem dúvida', () => {
    expect(parseDecimal('1.2.3')).toBeNull();
    expect(parseDecimal('12,3,4')).toBeNull();
    expect(parseDecimal('1,000.50')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('')).toBeNull();
  });
});
