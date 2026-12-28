import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView } from 'react-native';
import { EmptyState, Loading, Screen, TopBar } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { RequirePermission } from '@/src/features/auth/useCan';
import { instantClock, localDateKey } from '@/src/features/agenda/wallClock';
import { RowCard } from '@/src/features/contact/parts';
import { BoxPassButton } from '@/src/features/work/BoxPassButton';
import { DayChips } from '@/src/features/work/DayChips';
import { demoSessions } from '@/src/features/work/demo';
import { listClassSessions } from '@/src/shared/api/fitness-staff.api';
import { useBackAction, useBottomSpace } from '@/src/features/navigation/inBar';

/** Fitness → Aulas do site, no celular: as aulas do dia para a equipe abrir a lista e marcar presença. */
export default function ClassesScreenGuarded() {
  const { t } = useTranslation('work');
  return (
    <RequirePermission need="fitness:read" title={t('classes.title')}>
      <ClassesScreen />
    </RequirePermission>
  );
}

function ClassesScreen() {
  const { t } = useTranslation('work');
  const back = useBackAction();
  const bottom = useBottomSpace(24);
  const { mode } = useAuth();
  const [day, setDay] = useState(localDateKey());
  const q = useQuery({ queryKey: ['work', 'sessions', mode, day], queryFn: () => (mode === 'live' ? listClassSessions(day, day) : Promise.resolve(demoSessions(day))) });
  const items = [...(q.data ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return (
    <Screen>
      <TopBar title={t('classes.title')} onBack={back} safe />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: bottom, maxWidth: 720, width: '100%', alignSelf: 'center' }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <DayChips value={day} onChange={setDay} future />
        <BoxPassButton />
        {q.isLoading ? <Loading /> : q.isError ? <EmptyState icon="cloud-offline-outline" title={t('day.loadFailed')} actionLabel={t('day.retry')} onAction={() => void q.refetch()} /> : items.length === 0 ? (
          <EmptyState icon="barbell-outline" title={t('classes.empty')} />
        ) : (
          items.map((s) => (
            <RowCard
              key={s.id}
              title={`${instantClock(s.starts_at)} · ${s.title || s.class_name}`}
              lines={[
                s.capacity ? t('classes.spots', { occupied: s.occupied, capacity: s.capacity }) : t('classes.booked', { count: s.occupied }),
                s.instructor_name ? t('classes.with', { name: s.instructor_name }) : null,
              ]}
              onPress={() => router.push({ pathname: '/trabalho/aula/[id]', params: { id: s.id, title: s.title || s.class_name, starts: s.starts_at, ends: s.ends_at, workout: s.workout_id ?? '' } })}
            />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
