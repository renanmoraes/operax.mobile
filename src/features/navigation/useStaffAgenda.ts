import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/src/features/auth/AuthContext';
import { getActiveApps } from '@/src/shared/api/attendance.api';
import { hasPermission, PERMS } from '@/src/features/auth/permissions';

export function useStaffAgenda() {
  const { mode, user } = useAuth();
  const staff = user?.kind === 'staff' ? user : null;
  const q = useQuery({ queryKey: ['active-apps', staff?.tenant_id], queryFn: getActiveApps, enabled: mode === 'live' && !!staff, staleTime: 60_000 });
  return { loading: mode === 'live' && q.isPending, available: hasPermission(staff?.permissions, PERMS.agenda) && (mode !== 'live' || !!q.data?.includes('agenda')) };
}
