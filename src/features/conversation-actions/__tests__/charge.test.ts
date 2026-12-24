import { brl, cardMessage, centsFromInput, chargeMode, defaultDue, linkMessage, pixMessage } from '../charge';

describe('cobrar pela conversa', () => {
  it('lê o valor digitado em reais', () => {
    expect(centsFromInput('12,50')).toBe(1250);
    expect(centsFromInput('1.234,5')).toBe(123450);
    expect(centsFromInput('80')).toBe(8000);
    expect(centsFromInput('0')).toBeNull();
    expect(centsFromInput('')).toBeNull();
  });
  it('formata em reais', () => {
    expect(brl(123450)).toBe('R$ 1.234,50');
  });
  it('mensagens iguais às do site', () => {
    expect(pixMessage({ gross_charged_cents: 5000, description: 'aula avulsa', pix_copy_paste: 'COPIA' })).toContain('Segue o Pix referente a aula avulsa: R$ 50,00.');
    expect(cardMessage({ gross_charged_cents: 5000, description: null, payment_link: 'https://x', installments: 3 })).toContain('em até 3x no cartão');
    expect(linkMessage('Ana Souza', 'a mensalidade', 9900, 'https://l')).toBe('Oi, Ana! Segue o link para pagar a mensalidade (R$ 99,00): https://l');
  });
  it('vence em 3 dias', () => {
    expect(defaultDue(new Date(2026, 11, 30))).toBe('2027-01-02');
  });
  it('escolhe a forma de cobrar como o site', () => {
    const all = () => true;
    expect(chargeMode({ apps: ['finance', 'payments'], can: all, accounts: 1 })).toBe('link');
    expect(chargeMode({ apps: ['finance', 'payments'], can: all, accounts: 0 })).toBe('charge');
    expect(chargeMode({ apps: ['payments'], can: (p) => p !== 'payments:manage', accounts: 0 })).toBeNull();
  });
});

describe('valor com milhar', () => {
  it('"1.000" é mil reais, não um', () => {
    expect(centsFromInput('1.000')).toBe(100000);
    expect(centsFromInput('1.500')).toBe(150000);
    expect(centsFromInput('1,500.00', '.')).toBe(150000);
  });
});
