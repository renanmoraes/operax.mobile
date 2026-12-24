import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showDialog } from '@/src/design-system/Dialog';
import { colors, text } from '@/src/design-system/tokens';
import { Badge, Button, Card, EmptyState, Loading, Muted, Screen, TopBar } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { RequirePermission, useCan } from '@/src/features/auth/useCan';
import { instantClock } from '@/src/features/agenda/wallClock';
import { partLabel, partLines } from '@/src/features/fitness/parts';
import { demoBookings } from '@/src/features/work/demo';
import { getWorkout, listSessionBookings, markAttendance, type SessionBooking } from '@/src/shared/api/fitness-staff.api';
import { apiMessage } from '@/src/shared/api/pos.api';

const TONE: Partial<Record<SessionBooking['status'], 'success' | 'danger' | 'warn' | 'neutral' | 'primary'>> = { present: 'success', absent: 'danger', confirmed: 'primary', waitlisted: 'warn', offered: 'warn' };
const MARKABLE: SessionBooking['status'][] = ['confirmed', 'present', 'absent'];

export default function ClassScreenGuarded() {
  const { t } = useTranslation('work');
  return (
    <RequirePermission need="fitness:read" title={t('classes.title')}>
      <ClassScreen />
    </RequirePermission>
  );
}

function ClassScreen() {
  const { t } = useTranslation('work');
  const insets = useSafeAreaInsets();
  const { mode } = useAuth();
  const live = mode === 'live';
  const can = useCan();
  const canMark = can('fitness:manage_classes');
  const qc = useQueryClient();
  const { id, title, starts, ends, workout } = useLocalSearchParams<{ id: string; title?: string; starts?: string; ends?: string; workout?: string }>();
  const key = ['work', 'session-bookings', mode, id];
  const bookingsQ = useQuery({ queryKey: key, queryFn: () => (live ? listSessionBookings(id) : Promise.resolve(demoBookings(id))) });
  const workoutQ = useQuery({ queryKey: ['work', 'workout', workout], queryFn: () => getWorkout(workout!), enabled: live && !!workout });
  const mark = useMutation({
    mutationFn: ({ booking, status }: { booking: SessionBooking; status: 'present' | 'absent' }) => (live ? markAttendance(booking.id, status) : Promise.resolve()),
    onSuccess: (_r, v) => {
      if (!live) qc.setQueryData<SessionBooking[]>(key, (old) => (old ?? []).map((b) => (b.id === v.booking.id ? { ...b, status: v.status } : b)));
      else void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => void showDialog({ title: apiMessage(e) ?? t('classes.attendanceFailed'), tone: 'warn' }),
  });
  const bookings = (bookingsQ.data ?? []).filter((b) => b.status !== 'cancelled' && b.status !== 'expired');
  const w = workoutQ.data;

  return (
    <Screen>
      <TopBar title={title || t('classes.title')} onBack={() => router.back()} safe />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: insets.bottom + 24, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        {starts && ends ? <Muted>{`${instantClock(starts)} – ${instantClock(ends)}`}</Muted> : null}
        {bookingsQ.isLoading ? <Loading /> : bookingsQ.isError ? <EmptyState icon="cloud-offline-outline" title={t('day.loadFailed')} actionLabel={t('day.retry')} onAction={() => void bookingsQ.refetch()} /> : bookings.length === 0 ? (
          <EmptyState icon="people-outline" title={t('classes.noBookings')} />
        ) : (
          bookings.map((b) => (
            <Card key={b.id} style={styles.row}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.name} numberOfLines={1}>{b.contact_name ?? '—'}</Text>
                <View style={{ flexDirection: 'row' }}><Badge label={t(`classes.status.${b.status}`)} tone={TONE[b.status] ?? 'neutral'} /></View>
              </View>
              {canMark && MARKABLE.includes(b.status) ? (
                <View style={styles.marks}>
                  <Button label={t('classes.present')} compact variant={b.status === 'present' ? 'primary' : 'soft'} onPress={() => mark.mutate({ booking: b, status: 'present' })} />
                  <Button label={t('classes.absent')} compact variant={b.status === 'absent' ? 'primary' : 'ghost'} onPress={() => mark.mutate({ booking: b, status: 'absent' })} />
                </View>
              ) : null}
            </Card>
          ))
        )}
        <Text style={styles.section}>{t('classes.workout')}</Text>
        {!workout ? <Muted>{t('classes.noWorkout')}</Muted> : workoutQ.isLoading ? <Loading /> : w ? (
          <Card style={{ padding: 16, gap: 12 }}>
            <Text style={styles.name}>{w.title}</Text>
            {w.coach_note ? <Muted>{w.coach_note}</Muted> : null}
            {w.parts.map((p, i) => (
              <View key={i} style={{ gap: 2 }}>
                <Text style={styles.part}>{partLabel(p)}</Text>
                {partLines(p, w.exercise_snapshots, i, w.target_resolutions).map((l, j) => <Muted key={j}>{l}</Muted>)}
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  marks: { flexDirection: 'row', gap: 6 },
  name: { ...text.bodyStrong, color: colors.text },
  section: { ...text.section, color: colors.text, marginTop: 10 },
  part: { ...text.calloutStrong, color: colors.text },
});
