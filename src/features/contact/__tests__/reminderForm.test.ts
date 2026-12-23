import { maskTime, parseWhen, quickWhen, recurrenceOf, reminderPayload } from '../reminderForm';

const now = new Date(2026, 11, 23, 10, 0, 0);

describe('lembrete pela ficha', () => {
  it('aceita data e hora futuras', () => {
    expect(parseWhen('24/12/2026', '09:30', now)?.getHours()).toBe(9);
  });
  it('recusa data que já passou, que não existe ou mal digitada', () => {
    expect(parseWhen('23/12/2026', '09:00', now)).toBeNull();
    expect(parseWhen('31/02/2027', '09:00', now)).toBeNull();
    expect(parseWhen('2/1/2027', '9', now)).toBeNull();
  });
  it('atalhos caem às 9h do dia certo', () => {
    expect(quickWhen('tomorrow', now)).toEqual({ date: '24/12/2026', time: '09:00' });
    expect(quickWhen('week', now)).toEqual({ date: '30/12/2026', time: '09:00' });
    expect(quickWhen('month', now).date).toBe('23/01/2027');
  });
  it('"uma vez" termina depois do primeiro aviso, como no site', () => {
    expect(recurrenceOf('once')).toEqual({ unit: 'day', interval: 1, end: { type: 'count', value: 1 } });
    expect(recurrenceOf('weekly').end.type).toBe('never');
  });
  it('monta o corpo com o contato e aviso só para quem criou', () => {
    const p = reminderPayload({ contactId: 'c1', title: ' Ligar ', content: '', when: new Date(2027, 0, 1, 9), repeat: 'once' });
    expect(p).toMatchObject({ target_type: 'contact', target_id: 'c1', title: 'Ligar', notify_internal: true, notify_contact: false });
    expect('content' in p).toBe(false);
  });
  it('máscara da hora', () => {
    expect(maskTime('0930')).toBe('09:30');
    expect(maskTime('9')).toBe('9');
  });
});
