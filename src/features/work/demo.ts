import type { OsDetail, OsType } from '@/src/shared/api/service-orders.api';
import type { CheckinDay, ClassSession, SessionBooking } from '@/src/shared/api/fitness-staff.api';

/** Dados da demonstração (sem servidor) das telas de trabalho da equipe. */

const at = (day: string, hhmm: string) => `${day}T${hhmm}:00`;

export function demoCheckinDay(day: string): CheckinDay {
  const items: CheckinDay['items'] = [
    { id: 'd1', status: 'pending', reason: null, attempts: 1, plan_code: 'Gold', started_at: at(day, '07:42'), expires_at: at(day, '08:12'), validated_at: null, resolved_at: null, person: { name: 'Marina Costa', document: null, email: null, phone: null }, contact: null, can_retry: true, can_resolve: false },
    { id: 'd2', status: 'refused', reason: 'Plano sem acesso a esta unidade.', attempts: 2, plan_code: 'Basic', started_at: at(day, '07:15'), expires_at: at(day, '07:45'), validated_at: null, resolved_at: null, person: { name: 'Pedro Lima', document: null, email: null, phone: null }, contact: null, can_retry: false, can_resolve: true },
    { id: 'd3', status: 'validated', reason: null, attempts: 1, plan_code: 'Platinum', started_at: at(day, '06:58'), expires_at: at(day, '07:28'), validated_at: at(day, '06:58'), resolved_at: null, person: { name: 'Ana Souza', document: null, email: null, phone: null }, contact: null, can_retry: false, can_resolve: false },
  ];
  return { date: day, counts: { pending: 1, refused: 1, expired: 0, validated: 1, resolved: 0 }, items };
}

export function demoSessions(day: string): ClassSession[] {
  return [
    { id: 's1', class_id: 'c1', date: day, class_name: 'Funcional', title: 'Funcional 7h', modality: 'strength', workout_id: null, starts_at: at(day, '07:00'), ends_at: at(day, '08:00'), capacity: 12, occupied: 9, available: 3, instructor_name: 'Rafa', instructor_user_id: null },
    { id: 's2', class_id: 'c2', date: day, class_name: 'Corrida', title: 'Treino de pista', modality: 'running', workout_id: null, starts_at: at(day, '18:30'), ends_at: at(day, '19:30'), capacity: 20, occupied: 14, available: 6, instructor_name: 'Bia', instructor_user_id: null },
  ];
}

export function demoBookings(sessionId: string): SessionBooking[] {
  return ['Ana Souza', 'Pedro Lima', 'Marina Costa'].map((n, i) => ({ id: `${sessionId}-b${i}`, session_id: sessionId, contact_id: `ct${i}`, contact_name: n, status: i === 0 ? 'present' : 'confirmed' }));
}


export function demoServiceOrders(): OsDetail[] {
  const base = { execution_summary: null, attachments: [], mileage: null, scheduled_start_at: null };
  return [
    { ...base, id: 'os1', display_code: 'OS-0142', title: 'Troca de óleo e filtros', status: 'in_progress', priority: 'normal', due_at: null, description: 'Trocar óleo 5W30, filtro de óleo e de ar.', contact: { id: 'ct1', name: 'Ana Souza' }, responsible: { id: 'demo', name: 'Você' }, type: { id: 't1', name: 'Revisão' }, vehicle: { id: 'v1', plate: 'BRA2E19', brand: 'Fiat', model: 'Argo' }, checklist_items: [
      { id: 'i1', title: 'Foto do painel com a quilometragem', item_type: 'photo', is_required: true, required_for_status: null, status: 'pending', position: 0 },
      { id: 'i2', title: 'Conferir nível do óleo', item_type: 'boolean', is_required: false, required_for_status: null, status: 'completed', position: 1 },
      { id: 'i3', title: 'Assinatura do cliente na entrega', item_type: 'signature', is_required: true, required_for_status: null, status: 'pending', position: 2 },
    ] },
    { ...base, id: 'os2', display_code: 'OS-0141', title: 'Instalação de ar-condicionado', status: 'assigned', priority: 'high', due_at: null, description: 'Instalar split 12.000 BTUs na sala.', contact: { id: 'ct2', name: 'Pedro Lima' }, responsible: { id: 'demo', name: 'Você' }, type: { id: 't2', name: 'Instalação' }, vehicle: null, checklist_items: [] },
  ];
}

export const DEMO_OS_TYPES: OsType[] = [
  { id: 't1', name: 'Revisão' },
  { id: 't2', name: 'Instalação' },
];
