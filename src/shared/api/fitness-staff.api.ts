import type { FitnessModality, FitnessWorkoutView } from '@/src/features/fitness/types';
import { api } from './client';

/** Rotas do app Fitness usadas pela equipe (recepção e professor), as mesmas do site. */

// ---- Check-ins da TotalPass e da Wellhub (permissão fitness:aggregator_checkins)
export type CheckinStatus = 'pending' | 'validated' | 'refused' | 'expired' | 'resolved';
export type AggregatorCheckin = {
  id: string;
  status: CheckinStatus;
  reason: string | null;
  attempts: number;
  plan_code: string | null;
  started_at: string;
  expires_at: string | null;
  validated_at: string | null;
  resolved_at: string | null;
  person: { name: string | null; document: string | null; email: string | null; phone: string | null } | null;
  contact: { id: string; name: string } | null;
  can_retry: boolean;
  can_resolve: boolean;
};
export type CheckinDay = { date: string; counts: Record<CheckinStatus, number>; items: AggregatorCheckin[] };

export async function listAggregatorCheckins(date?: string): Promise<CheckinDay> {
  const { data } = await api.get('/api/apps/fitness/aggregators/checkins', { params: date ? { date } : {} });
  return {
    date: data?.date ?? date ?? '',
    counts: { pending: 0, validated: 0, refused: 0, expired: 0, resolved: 0, ...(data?.counts ?? {}) },
    items: Array.isArray(data?.items) ? data.items : [],
  };
}
export async function retryAggregatorCheckin(id: string): Promise<AggregatorCheckin> {
  const { data } = await api.post(`/api/apps/fitness/aggregators/checkins/${id}/retry`, {});
  return data as AggregatorCheckin;
}
export async function resolveAggregatorCheckin(id: string): Promise<void> {
  await api.post(`/api/apps/fitness/aggregators/checkins/${id}/resolve`, {});
}
// ---- Mural do box: "Liberar hoje" (permissão fitness:box_pass)
export type BoxPass = { url: string; expires_at: string };
export async function issueBoxPass(): Promise<BoxPass> {
  const { data } = await api.post('/api/apps/fitness/box-board/passes', {});
  return data as BoxPass;
}
/** Aviso do servidor de que a lista mudou (sala da empresa). */
export const AGGREGATOR_CHECKINS_EVENT = 'fitness:aggregator_checkins';

// ---- Aulas do dia e presença (fitness:read para ver, fitness:manage_classes para marcar)
export type ClassSession = {
  id: string;
  class_id: string;
  date: string;
  class_name: string;
  title: string | null;
  modality: FitnessModality | string | null;
  workout_id: string | null;
  starts_at: string;
  ends_at: string;
  capacity: number | null;
  occupied: number;
  available: number | null;
  instructor_name: string | null;
  instructor_user_id: string | null;
};
export type SessionBookingStatus = 'confirmed' | 'waitlisted' | 'offered' | 'cancelled' | 'late_cancelled' | 'present' | 'absent' | 'expired';
export type SessionBooking = { id: string; session_id: string; contact_id: string; contact_name: string | null; status: SessionBookingStatus };

export async function listClassSessions(from: string, to: string): Promise<ClassSession[]> {
  const { data } = await api.get('/api/apps/fitness/sessions', { params: { from, to } });
  return Array.isArray(data) ? (data as ClassSession[]) : Array.isArray(data?.data) ? (data.data as ClassSession[]) : [];
}
/** Aula ainda sem sessão criada vem com id virtual "<turma>:<dia>" e não tem inscritos. */
export const isVirtualSession = (id: string) => id.includes(':');
export async function listSessionBookings(sessionId: string): Promise<SessionBooking[]> {
  if (isVirtualSession(sessionId)) return [];
  const { data } = await api.get(`/api/apps/fitness/sessions/${sessionId}/bookings`);
  return Array.isArray(data) ? (data as SessionBooking[]) : [];
}
export async function markAttendance(bookingId: string, status: 'present' | 'absent'): Promise<void> {
  await api.post(`/api/apps/fitness/bookings/${bookingId}/attendance`, { status });
}

// ---- Treino do dia (fitness:read)
export async function getWorkout(id: string): Promise<FitnessWorkoutView> {
  const { data } = await api.get(`/api/apps/fitness/workouts/${id}`);
  return { ...data, parts: data?.parts ?? [], exercise_snapshots: data?.exercise_snapshots ?? [] } as FitnessWorkoutView;
}
