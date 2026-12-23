import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Badge, Button } from '@/src/design-system/ui';
import { useCan } from '@/src/features/auth/useCan';
import { getContact } from '@/src/shared/api/contacts.api';
import { listContactServiceOrders } from '@/src/shared/api/contact-extras.api';
import { dayLabel } from '../format';
import { QueryState, RowCard } from '../parts';

const STATUSES = ['draft', 'pending_approval', 'approved', 'scheduled', 'assigned', 'in_progress', 'on_hold', 'waiting_customer', 'waiting_material', 'waiting_third_party', 'completed', 'accepted', 'cancelled', 'reopened', 'archived'] as const;
const PRIORITIES = ['low', 'normal', 'high', 'urgent', 'critical'] as const;
const DONE = new Set(['completed', 'accepted']);
const STOP = new Set(['cancelled', 'archived']);

export function ServiceOrdersSection({ contactId }: { contactId: string }) {
  const { t } = useTranslation(['contactMore', 'work']);
  const q = useQuery({ queryKey: ['contact', contactId, 'service-orders'], queryFn: () => listContactServiceOrders(contactId) });
  const can = useCan();
  const contactQ = useQuery({ queryKey: ['contact', contactId], queryFn: () => getContact(contactId), enabled: can('service_orders:create') });
  const items = q.data ?? [];
  return (
    <View style={{ gap: 12 }}>
    <QueryState loading={q.isLoading} error={q.isError} failure={q.error} empty={items.length === 0} emptyIcon="clipboard-outline" emptyTitle={t('serviceOrders.empty')} onRetry={() => void q.refetch()}>
      <View style={{ gap: 10 }}>
        {items.map((o) => {
          const status = (STATUSES as readonly string[]).includes(o.status) ? t(`serviceOrders.status.${o.status as (typeof STATUSES)[number]}`) : o.status;
          const prio = (PRIORITIES as readonly string[]).includes(o.priority) ? t(`serviceOrders.priority.${o.priority as (typeof PRIORITIES)[number]}`) : null;
          return (
            <RowCard
              key={o.id}
              title={`${o.display_code} · ${o.title}`}
              lines={[o.responsible?.name || t('serviceOrders.noOwner'), o.due_at ? t('serviceOrders.due', { date: dayLabel(o.due_at) }) : t('serviceOrders.noDue')]}
              right={
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Badge label={status} tone={DONE.has(o.status) ? 'success' : STOP.has(o.status) ? 'neutral' : 'primary'} />
                  {prio && (o.priority === 'high' || o.priority === 'urgent' || o.priority === 'critical') ? <Badge label={prio} tone="danger" /> : null}
                </View>
              }
              onPress={() => router.push(`/trabalho/os/${o.id}`)}
            />
          );
        })}
      </View>
    </QueryState>
      {can('service_orders:create') ? (
        <Button label={t('work:os.new')} variant="soft" icon="add" onPress={() => router.push({ pathname: '/trabalho/os/nova', params: { contactId, contactName: contactQ.data?.name ?? '' } })} />
      ) : null}
    </View>
  );
}
