import type { QuoteChange, QuoteChangeSide } from '@/src/shared/api/portal.api';
import { changeLines, versionStatus } from '../quoteChangeText';

jest.mock('@/src/i18n', () => ({
  __esModule: true,
  default: { t: (k: string, v?: Record<string, unknown>) => [k.replace('portal:services.', ''), ...Object.values(v ?? {})].join('|').replace(/\u00a0/g, ' ') },
  locale: () => 'pt-BR',
}));

const side = (over: Partial<QuoteChangeSide> = {}): QuoteChangeSide => ({ description: 'Filtro', quantity: 1, unit: 'un', unit_price_cents: 10000, discount_cents: 0, total_cents: 10000, ...over });
const change = (before: QuoteChangeSide | null, after: QuoteChangeSide | null): QuoteChange => ({ kind: 'changed', description: 'Filtro', detail: '', before, after });

describe('o que mudou no orçamento', () => {
  it('preço traz o valor de antes e o de agora', () => {
    expect(changeLines(change(side(), side({ unit_price_cents: 12000, total_cents: 12000 })))).toEqual(['change.price|R$ 100,00|R$ 120,00']);
  });
  it('junta quantidade e observação', () => {
    expect(changeLines(change(side(), side({ quantity: 2, note: 'Vai a Bosch' })))).toEqual(['change.quantity|1 un|2 un', 'note|Vai a Bosch']);
  });
  it('item novo e item retirado', () => {
    expect(changeLines(change(null, side()))).toEqual(['change.added|1 un|R$ 100,00']);
    expect(changeLines(change(side(), null))).toEqual(['change.removed|1 un|R$ 100,00']);
  });
  it('versão registrada pela empresa não diz que a pessoa aprovou', () => {
    expect(versionStatus({ status: 'accepted', registered_by_company: true })).toBe('versionStatus.company');
  });
});
