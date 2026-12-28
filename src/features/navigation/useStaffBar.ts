import { useQuery } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '@/src/features/auth/AuthContext';
import { useCan } from '@/src/features/auth/useCan';
import { getActiveApps } from '@/src/shared/api/attendance.api';
import { chooseBar, type BarItem } from './tabBar';
import { useStaffAgenda } from './useStaffAgenda';

/** Aba que a pessoa fixou na barra, guardada no aparelho por usuário. */
const pins = new Map<string, BarItem | null>();
const listeners = new Set<() => void>();
const pinKey = (userId: string) => `operax_bar_pin_${userId.replace(/[^\w.-]/g, '_')}`;
const loading = new Set<string>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function notify() {
  listeners.forEach((fn) => fn());
}
async function loadPin(userId: string) {
  if (pins.has(userId) || loading.has(userId)) return;
  loading.add(userId);
  const saved = await SecureStore.getItemAsync(pinKey(userId)).catch(() => null);
  pins.set(userId, (saved as BarItem | null) || null);
  loading.delete(userId);
  notify();
}

export async function setPinnedTab(userId: string, item: BarItem | null): Promise<void> {
  pins.set(userId, item);
  notify();
  if (item) await SecureStore.setItemAsync(pinKey(userId), item).catch(() => undefined);
  else await SecureStore.deleteItemAsync(pinKey(userId)).catch(() => undefined);
}

/** O que a pessoa pode abrir hoje, os apps da empresa e as abas do meio da barra. */
export function useStaffBar() {
  const { mode, user } = useAuth();
  const can = useCan();
  const agenda = useStaffAgenda();
  const staff = user?.kind === 'staff' ? user : null;
  const live = mode === 'live';
  const appsQ = useQuery({ queryKey: ['active-apps'], enabled: live && !!staff, staleTime: 10 * 60_000, queryFn: getActiveApps });
  // Na demonstração tudo aparece; a barra fica como a de uma academia que vende.
  const apps = useMemo(() => (live ? appsQ.data ?? [] : ['fitness', 'pos', 'agenda']), [live, appsQ.data]);
  const has = (app: string) => !live || apps.includes(app);

  useEffect(() => {
    if (staff?.id) void loadPin(staff.id);
  }, [staff?.id]);
  const pinned = useSyncExternalStore(subscribe, () => (staff?.id ? pins.get(staff.id) ?? null : null), () => null);

  const available = new Set<BarItem>();
  if (agenda.available) available.add('agenda');
  if (can('posSell') && has('pos')) available.add('pdv');
  if (can('contacts')) available.add('people');
  available.add('notifications');
  if (can('serviceOrders') && has('service-orders')) available.add('serviceOrders');
  if (can('stock') && has('inventory-catalog')) available.add('stock');
  if (can('fitnessClasses') && has('fitness')) available.add('classes');
  if (can('aggregatorCheckins') && has('fitness')) available.add('checkins');
  if (can('summary')) available.add('summary');
  if (can('kanban')) available.add('kanban');

  const bar = chooseBar({ available, apps, pinned });
  return {
    bar,
    available,
    pinned,
    setPinned: (item: BarItem | null) => (staff?.id ? setPinnedTab(staff.id, item) : Promise.resolve()),
  };
}
