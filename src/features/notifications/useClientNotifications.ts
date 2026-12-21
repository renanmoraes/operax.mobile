import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { usePortalScope } from '@/src/features/portal/usePortal';
import { portalNotifications } from '@/src/shared/api/portal.api';

export function useClientNotifications(page = 1) {
  const { tenant, enabled } = usePortalScope();
  const { i18n } = useTranslation();
  const lang = i18n.resolvedLanguage?.slice(0, 2) ?? 'pt';
  return useQuery({ queryKey: ['portal', tenant, 'notifications', lang, page], queryFn: () => portalNotifications(page, lang), enabled, refetchInterval: 20_000 });
}
