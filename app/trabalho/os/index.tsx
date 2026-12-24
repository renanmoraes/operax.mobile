import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { colors, radii, typography } from '@/src/design-system/tokens';
import { Badge, Button, EmptyState, IconButton, Loading, Screen, Segmented, TopBar } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { RequirePermission, useCan } from '@/src/features/auth/useCan';
import { RowCard } from '@/src/features/contact/parts';
import { demoServiceOrders } from '@/src/features/work/demo';
import { OPEN_STATUSES } from '@/src/features/work/os';
import { listServiceOrders, type OsListItem, type OsPriority } from '@/src/shared/api/service-orders.api';
import { locale } from '@/src/i18n';
import { useBackAction, useBottomSpace } from '@/src/features/navigation/inBar';

type Scope = 'mine' | 'open' | 'all';
const PRIO_TONE: Record<OsPriority, 'neutral' | 'warn' | 'danger'> = { low: 'neutral', normal: 'neutral', high: 'warn', urgent: 'danger', critical: 'danger' };

/** Ordens de serviço no celular: as minhas, as em aberto ou todas, com busca. */
export default function OsListGuarded() {
  const { t } = useTranslation('work');
  return (
    <RequirePermission need="service_orders:read" title={t('os.title')}>
      <OsList />
    </RequirePermission>
  );
}

function OsList() {
  const { t } = useTranslation('work');
  const back = useBackAction();
  const bottom = useBottomSpace(24);
  const { user, mode } = useAuth();
  const live = mode === 'live';
  const can = useCan();
  const me = user?.kind === 'staff' ? user.id : undefined;
  const [scope, setScope] = useState<Scope>('mine');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const h = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);
  const q = useQuery({
    queryKey: ['work', 'os', mode, scope, debounced],
    queryFn: async (): Promise<OsListItem[]> => {
      if (!live) return demoServiceOrders();
      const base = { ...(debounced ? { search: debounced } : {}), ...(scope === 'mine' && me ? { responsible_user_id: me } : {}) };
      if (scope !== 'open') return (await listServiceOrders(base)).items;
      // O servidor filtra um status por vez: cada etapa aberta é pedida no servidor, para a OS parada há meses
      // não sumir atrás das 50 mexidas por último.
      const pages = await Promise.all(OPEN_STATUSES.map((status) => listServiceOrders({ ...base, status, limit: 100 })));
      return pages.flatMap((p) => p.items).sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''));
    },
  });
  const items = q.data ?? [];
  const dateFmt = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'short' });

  return (
    <Screen>
      <TopBar title={t('os.title')} onBack={back} safe right={can('service_orders:create') ? <IconButton icon="add" accessibilityLabel={t('os.new')} onPress={() => router.push('/trabalho/os/nova')} /> : undefined} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: bottom, maxWidth: 720, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <Segmented value={scope} onChange={(v) => setScope(v as Scope)} options={[{ key: 'mine', label: t('os.mine') }, { key: 'open', label: t('os.open') }, { key: 'all', label: t('os.all') }]} />
        <TextInput value={search} onChangeText={setSearch} placeholder={t('os.search')} placeholderTextColor={colors.textMuted} style={styles.search} accessibilityLabel={t('os.search')} />
        {q.isLoading ? <Loading /> : q.isError ? <EmptyState icon="cloud-offline-outline" title={t('day.loadFailed')} actionLabel={t('day.retry')} onAction={() => void q.refetch()} /> : items.length === 0 ? (
          <View style={{ gap: 12 }}>
            <EmptyState icon="clipboard-outline" title={t('os.empty')} />
            {can('service_orders:create') ? <Button label={t('os.new')} onPress={() => router.push('/trabalho/os/nova')} /> : null}
          </View>
        ) : (
          items.map((o) => (
            <RowCard
              key={o.id}
              title={`${o.display_code} · ${o.title}`}
              lines={[o.contact?.name, [o.responsible?.name ?? t('os.noResponsible'), o.due_at ? t('os.due', { date: dateFmt(o.due_at) }) : null].filter(Boolean).join(' · ')]}
              right={
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={t(`os.status.${o.status}`)} tone={o.status === 'completed' || o.status === 'accepted' ? 'success' : o.status === 'cancelled' ? 'danger' : 'primary'} />
                  {o.priority !== 'normal' && o.priority !== 'low' ? <Badge label={t(`os.priority.${o.priority}`)} tone={PRIO_TONE[o.priority]} /> : null}
                </View>
              }
              onPress={() => router.push(`/trabalho/os/${o.id}`)}
            />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.control, paddingHorizontal: 14, paddingVertical: 11, fontFamily: typography.fontFamily, fontSize: 15, color: colors.text, backgroundColor: colors.cardBg },
});
