import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, text } from '@/src/design-system/tokens';
import { Card, EmptyState, Muted, Screen, StatTile, TopBar } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { useCan } from '@/src/features/auth/useCan';
import { addDaysKey, localDateKey, wallClock } from '@/src/features/agenda/wallClock';
import { RowCard } from '@/src/features/contact/parts';
import { locale } from '@/src/i18n';
import { getActiveApps } from '@/src/shared/api/attendance.api';
import { listAllBookings } from '@/src/shared/api/bookings.api';
import { getConversationsToday, getSalesSummary } from '@/src/shared/api/summary.api';

export const SUMMARY_PERMS = {
  conversations: ['analytics:view', 'dashboard:operational', 'analytics:read_operational'],
  sales: 'pos:reports',
  agenda: ['scheduling:read_all', 'scheduling:read_own'],
} as const;

/** Resumo do dia para o dono e o gestor: conversas, vendas e agenda de hoje numa tela só. */
export default function SummaryScreen() {
  const { t } = useTranslation('work');
  const insets = useSafeAreaInsets();
  const { mode } = useAuth();
  const live = mode === 'live';
  const can = useCan();
  const today = localDateKey();
  const appsQ = useQuery({ queryKey: ['active-apps'], queryFn: getActiveApps, enabled: live, staleTime: 10 * 60_000 });
  const apps = live ? appsQ.data ?? [] : ['pos', 'agenda'];
  const showConv = can(SUMMARY_PERMS.conversations);
  const showSales = can(SUMMARY_PERMS.sales) && apps.includes('pos');
  const showAgenda = can(SUMMARY_PERMS.agenda);

  const convQ = useQuery({
    queryKey: ['work', 'summary', 'conv', mode, today],
    enabled: showConv,
    queryFn: async () => (live ? getConversationsToday() : { total_new: 18, total_open: 7, total_closed: 11, active_without_reply: 2, sla_compliance_pct: 94, avg_first_response_seconds: 240 }),
  });
  const salesQ = useQuery({
    queryKey: ['work', 'summary', 'sales', mode, today],
    enabled: showSales,
    queryFn: async () => {
      if (!live) return { net_total: 2480.5, sale_count: 23, average_ticket: 107.85 };
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      return getSalesSummary(start.toISOString(), end.toISOString());
    },
  });
  const agendaQ = useQuery({
    queryKey: ['work', 'summary', 'agenda', mode, today],
    enabled: showAgenda && live,
    queryFn: async () => {
      const r = await listAllBookings({ from: today, to: addDaysKey(today, 1) });
      if (!r.ok) throw new Error(r.message);
      return r.items.filter((b) => b.starts_at.slice(0, 10) === today && b.status !== 'cancelled').sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    },
  });
  const money = (v: number) => v.toLocaleString(locale(), { style: 'currency', currency: 'BRL' });
  const nowWall = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
  const bookings = agendaQ.data ?? [];
  const nextOnes = bookings.filter((b) => wallClock(b.starts_at) >= nowWall).slice(0, 3);
  const refreshing = convQ.isRefetching || salesQ.isRefetching || agendaQ.isRefetching;
  const refresh = () => {
    void convQ.refetch();
    void salesQ.refetch();
    void agendaQ.refetch();
  };
  const c = convQ.data;
  const s = salesQ.data;

  return (
    <Screen>
      <TopBar title={t('summary.title')} onBack={() => router.back()} safe />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: insets.bottom + 24, maxWidth: 720, width: '100%', alignSelf: 'center' }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <Muted>{new Date().toLocaleDateString(locale(), { weekday: 'long', day: '2-digit', month: 'long' })}</Muted>
        {!showConv && !showSales && !showAgenda ? <EmptyState icon="stats-chart-outline" title={t('summary.nothing')} /> : null}
        {showConv ? (
          <Card style={styles.card}>
            <Text style={styles.section}>{t('summary.conversations')}</Text>
            {convQ.isError ? <Muted>{t('summary.failed')}</Muted> : (
              <View style={styles.grid}>
                <StatTile value={c ? String(c.total_open) : '–'} label={t('summary.open')} style={styles.tile} />
                <StatTile value={c ? String(c.active_without_reply) : '–'} label={t('summary.waiting')} accent={!!c && c.active_without_reply > 0} style={styles.tile} />
                <StatTile value={c ? String(c.total_new) : '–'} label={t('summary.new')} style={styles.tile} />
                <StatTile value={c?.sla_compliance_pct != null ? `${Math.round(c.sla_compliance_pct)}%` : '–'} label={t('summary.sla')} style={styles.tile} />
              </View>
            )}
          </Card>
        ) : null}
        {showSales ? (
          <Card style={styles.card}>
            <Text style={styles.section}>{t('summary.sales')}</Text>
            {salesQ.isError ? <Muted>{t('summary.failed')}</Muted> : (
              <View style={styles.grid}>
                <StatTile value={s ? money(s.net_total) : '–'} label={t('summary.revenue')} style={styles.tileWide} />
                <StatTile value={s ? String(s.sale_count) : '–'} label={t('summary.salesCount')} style={styles.tile} />
                <StatTile value={s ? money(s.average_ticket) : '–'} label={t('summary.ticket')} style={styles.tile} />
              </View>
            )}
          </Card>
        ) : null}
        {showAgenda ? (
          <Card style={styles.card}>
            <Text style={styles.section}>{t('summary.agenda')}</Text>
            {!live ? <Muted>{t('summary.bookings', { count: 9 })}</Muted> : agendaQ.isError ? <Muted>{t('summary.failed')}</Muted> : (
              <>
                <Muted>{t('summary.bookings', { count: bookings.length })}</Muted>
                {nextOnes.map((b) => (
                  <RowCard key={b.id} title={`${wallClock(b.starts_at)} · ${b.client_name ?? '—'}`} lines={[b.service_name, b.provider_name]} onPress={() => router.push('/(app)/agenda')} />
                ))}
              </>
            )}
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
  section: { ...text.section, color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%' },
  tileWide: { flexGrow: 1, flexBasis: '100%' },
});
