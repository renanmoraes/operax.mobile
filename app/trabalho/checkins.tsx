import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { confirmDialog, showDialog } from '@/src/design-system/Dialog';
import { colors, text } from '@/src/design-system/tokens';
import { Badge, Button, Card, EmptyState, Loading, Muted, Screen, TopBar } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { RequirePermission, useCan } from '@/src/features/auth/useCan';
import { instantClock, localDateKey } from '@/src/features/agenda/wallClock';
import { BoxPassButton } from '@/src/features/work/BoxPassButton';
import { DayChips } from '@/src/features/work/DayChips';
import { demoCheckinDay } from '@/src/features/work/demo';
import { AGGREGATOR_CHECKINS_EVENT, listAggregatorCheckins, resolveAggregatorCheckin, retryAggregatorCheckin, type AggregatorCheckin, type CheckinStatus } from '@/src/shared/api/fitness-staff.api';
import { apiMessage } from '@/src/shared/api/pos.api';
import { useSocketEvents } from '@/src/shared/realtime/socket';
import { useBackAction, useBottomSpace } from '@/src/features/navigation/inBar';

const TONE: Record<CheckinStatus, 'warn' | 'success' | 'danger' | 'neutral'> = { pending: 'warn', validated: 'success', refused: 'danger', expired: 'danger', resolved: 'neutral' };
const ORDER: CheckinStatus[] = ['pending', 'refused', 'expired', 'validated', 'resolved'];

/** Fitness → Check-ins do site, no celular: quem entrou pela TotalPass ou pela Wellhub e o que ficou pendente. */
export default function CheckinsScreenGuarded() {
  const { t } = useTranslation('work');
  return (
    <RequirePermission need="checkinsScreen" title={t('checkins.title')}>
      <CheckinsScreen />
    </RequirePermission>
  );
}

function CheckinsScreen() {
  const { t } = useTranslation('work');
  const back = useBackAction();
  const bottom = useBottomSpace(24);
  const { mode } = useAuth();
  const live = mode === 'live';
  const qc = useQueryClient();
  // Quem só libera o Mural do box (o instrutor) entra aqui para o botão, sem ver a lista de quem entrou.
  const seesList = useCan()('aggregatorCheckins');
  const [day, setDay] = useState(localDateKey());
  const key = ['work', 'checkins', mode, day];
  const q = useQuery({ queryKey: key, enabled: seesList, queryFn: () => (live ? listAggregatorCheckins(day) : Promise.resolve(demoCheckinDay(day))) });
  // O servidor avisa quando a lista muda; recarrega na hora.
  useSocketEvents({ [AGGREGATOR_CHECKINS_EVENT]: () => void qc.invalidateQueries({ queryKey: ['work', 'checkins'] }) }, live && seesList);
  const items = q.data?.items ?? [];
  const counts = q.data?.counts;

  return (
    <Screen>
      <TopBar title={t('checkins.title')} onBack={back} safe />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: bottom, maxWidth: 720, width: '100%', alignSelf: 'center' }} refreshControl={seesList ? <RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} /> : undefined}>
        {seesList ? <DayChips value={day} onChange={setDay} /> : <Muted>{t('boxPass.onlyHint')}</Muted>}
        <BoxPassButton />
        {!seesList ? null : counts ? (
          <View style={styles.counts}>
            {ORDER.filter((s) => counts[s] > 0).map((s) => (
              <Badge key={s} label={`${t(`checkins.status.${s}`)} · ${counts[s]}`} tone={TONE[s]} />
            ))}
          </View>
        ) : null}
        {!seesList ? null : q.isLoading ? <Loading /> : q.isError ? (
          <EmptyState icon="cloud-offline-outline" title={t('checkins.failed')} actionLabel={t('checkins.retry')} onAction={() => void q.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon="enter-outline" title={t('checkins.empty')} />
        ) : (
          items.map((c) => <CheckinCard key={c.id} item={c} live={live} onChanged={() => void qc.invalidateQueries({ queryKey: ['work', 'checkins'] })} />)
        )}
      </ScrollView>
    </Screen>
  );
}

function CheckinCard({ item, live, onChanged }: { item: AggregatorCheckin; live: boolean; onChanged: () => void }) {
  const { t } = useTranslation('work');
  const fail = (e: unknown) => void showDialog({ title: apiMessage(e) ?? t('checkins.failed'), tone: 'warn' });
  const retry = useMutation({ mutationFn: () => (live ? retryAggregatorCheckin(item.id) : Promise.resolve(item)), onSuccess: onChanged, onError: fail });
  const resolve = useMutation({ mutationFn: () => (live ? resolveAggregatorCheckin(item.id) : Promise.resolve()), onSuccess: onChanged, onError: fail });
  const askResolve = async () => {
    const ok = await confirmDialog({ title: t('checkins.resolveTitle'), message: t('checkins.resolveBody'), confirmLabel: t('checkins.resolve') });
    if (ok) resolve.mutate();
  };
  const name = item.contact?.name ?? item.person?.name ?? t('checkins.noName');
  return (
    <Card style={{ padding: 16, gap: 10 }}>
      <View style={styles.head}>
        <Text style={styles.name} numberOfLines={2}>{name}</Text>
        <Badge label={t(`checkins.status.${item.status}`)} tone={TONE[item.status]} />
      </View>
      <Muted>{[t('checkins.started', { time: instantClock(item.started_at) }), item.plan_code, t('checkins.attempts', { count: item.attempts })].filter(Boolean).join(' · ')}</Muted>
      {item.reason ? <Text style={styles.reason}>{item.reason}</Text> : null}
      {item.can_retry || item.can_resolve || item.contact ? (
        <View style={styles.actions}>
          {item.can_retry ? <Button label={t('checkins.retry')} compact loading={retry.isPending} onPress={() => retry.mutate()} /> : null}
          {item.can_resolve ? <Button label={t('checkins.resolve')} compact variant="soft" loading={resolve.isPending} onPress={() => void askResolve()} /> : null}
          {item.contact ? <Button label={t('checkins.openContact')} compact variant="ghost" onPress={() => router.push(`/contact/${item.contact!.id}`)} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  name: { ...text.title, color: colors.text, flex: 1 },
  reason: { ...text.body, color: colors.text },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
