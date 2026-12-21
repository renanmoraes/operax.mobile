import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Badge, Body, Button, Card, EmptyState, Muted, PressableScale } from '@/src/design-system/ui';
import { typography, colors } from '@/src/design-system/tokens';
import { PortalPage, errorText } from '@/src/features/portal/PortalPage';
import { usePortalScope } from '@/src/features/portal/usePortal';
import { shortDate } from '@/src/features/portal/format';
import { useFocusRefetch } from '@/src/features/portal/useFocusRefetch';
import { useClientNotifications } from '@/src/features/notifications/useClientNotifications';
import { clientNotificationRoute } from '@/src/features/notifications/clientNotificationRoute';
import { portalReadAllNotifications, portalReadNotification, type PortalNotification } from '@/src/shared/api/portal.api';

export default function ClientNotificationsScreen() {
  const { t } = useTranslation('portal');
  const { tenant } = usePortalScope();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const q = useClientNotifications(page);
  useFocusRefetch(q.refetch);
  const refresh = () => qc.invalidateQueries({ queryKey: ['portal', tenant, 'notifications'] });
  const open = useMutation({ mutationFn: async (item: PortalNotification) => {
    await portalReadNotification(item.id);
    await refresh();
    const route = clientNotificationRoute(item.data.url);
    if (route) router.push(route as never);
  } });
  const readAll = useMutation({ mutationFn: portalReadAllNotifications, onSuccess: refresh });
  return <PortalPage title={t('notifications.title')} loading={q.isLoading} error={q.isError ? errorText(q.error, t('common.loadFail')) : null} onRetry={() => void q.refetch()}>
    {q.data?.unread ? <Button label={t('notifications.readAll')} variant="soft" loading={readAll.isPending} onPress={() => readAll.mutate()} /> : null}
    {open.isError || readAll.isError ? <Muted>{t('common.loadFail')}</Muted> : null}
    {q.data && !q.data.items.length ? <EmptyState icon="notifications-outline" title={t('notifications.empty')} /> : null}
    {q.data?.items.map((item) => <PressableScale key={item.id} accessibilityRole="button" disabled={open.isPending} onPress={() => open.mutate(item)}>
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Text style={{ flex: 1, fontFamily: typography.fontFamilyBold, fontSize: 16, color: colors.text }}>{item.title}</Text>
          {!item.read_at ? <Badge label={t('notifications.unread')} tone="primary" /> : null}
        </View>
        <Body>{item.body}</Body><Muted>{shortDate(item.created_at)}</Muted>
      </Card>
    </PressableScale>)}
    <View style={{ gap: 8 }}>
      {page > 1 ? <Button variant="ghost" label={t('notifications.previous')} onPress={() => setPage(page - 1)} /> : null}
      {q.data?.has_more ? <Button variant="soft" label={t('notifications.next')} onPress={() => setPage(page + 1)} /> : null}
    </View>
  </PortalPage>;
}
