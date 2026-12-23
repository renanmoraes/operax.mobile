/** Regras do lembrete criado pela ficha do contato. Mesma forma do site (`CreateReminderModal`): avisa só a pessoa. */

export type RepeatChoice = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export const REPEAT_CHOICES: readonly RepeatChoice[] = ['once', 'daily', 'weekly', 'monthly', 'yearly'];

type Recurrence = { unit: 'day' | 'week' | 'month' | 'year'; interval: number; end: { type: 'never' | 'count'; value?: number } };

/** As mesmas repetições prontas do site (`lib/recorrencia.ts`). */
export function recurrenceOf(choice: RepeatChoice): Recurrence {
  switch (choice) {
    case 'daily': return { unit: 'day', interval: 1, end: { type: 'never' } };
    case 'weekly': return { unit: 'week', interval: 1, end: { type: 'never' } };
    case 'monthly': return { unit: 'month', interval: 1, end: { type: 'never' } };
    case 'yearly': return { unit: 'year', interval: 1, end: { type: 'never' } };
    default: return { unit: 'day', interval: 1, end: { type: 'count', value: 1 } };
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "dd/mm/aaaa" + "hh:mm" no relógio do aparelho; nulo se não existe ou já passou. */
export function parseWhen(dateBr: string, hhmm: string, now = new Date()): Date | null {
  const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateBr.trim());
  const h = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!d || !h) return null;
  const when = new Date(Number(d[3]), Number(d[2]) - 1, Number(d[1]), Number(h[1]), Number(h[2]), 0, 0);
  if (when.getDate() !== Number(d[1]) || when.getMonth() !== Number(d[2]) - 1) return null;
  return when.getTime() > now.getTime() ? when : null;
}

/** Atalhos do formulário: amanhã às 9h, daqui a uma semana às 9h, daqui a um mês às 9h. */
export function quickWhen(kind: 'tomorrow' | 'week' | 'month', now = new Date()): { date: string; time: string } {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0, 0);
  if (kind === 'tomorrow') d.setDate(d.getDate() + 1);
  if (kind === 'week') d.setDate(d.getDate() + 7);
  if (kind === 'month') d.setMonth(d.getMonth() + 1);
  return { date: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`, time: '09:00' };
}

export function reminderPayload(input: { contactId: string; title: string; content: string; when: Date; repeat: RepeatChoice; timezone?: string }) {
  return {
    target_type: 'contact' as const,
    target_id: input.contactId,
    title: input.title.trim(),
    ...(input.content.trim() ? { content: input.content.trim() } : {}),
    first_fire_at: input.when.toISOString(),
    ...(input.timezone ? { timezone: input.timezone } : {}),
    recurrence: recurrenceOf(input.repeat),
    // Sem lista de pessoas, o servidor avisa quem criou (no sino do app e do site).
    notify_internal: true,
    internal_channels: ['in_app'] as const,
    notify_contact: false,
  };
}

/** Põe os dois pontos depois de dois dígitos: "0930" → "09:30". */
export function maskTime(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
}
