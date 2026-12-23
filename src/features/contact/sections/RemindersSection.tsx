import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { colors, typography } from '@/src/design-system/tokens';
import { Badge, Button, Chip, Field } from '@/src/design-system/ui';
import { useCan } from '@/src/features/auth/useCan';
import { maskDate } from '@/src/features/pos/signup';
import { createContactReminder, listContactReminders } from '@/src/shared/api/contact-extras.api';
import { stampLabel } from '../format';
import { QueryState, RowCard } from '../parts';
import { maskTime, parseWhen, quickWhen, REPEAT_CHOICES, reminderPayload, type RepeatChoice } from '../reminderForm';

const TONE = { active: 'primary', paused: 'warn', completed: 'success', cancelled: 'neutral' } as const;

export function RemindersSection({ contactId }: { contactId: string }) {
  const { t } = useTranslation('contactMore');
  const can = useCan();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['reminders', 'contact', contactId], queryFn: () => listContactReminders(contactId) });
  const [adding, setAdding] = useState(false);
  const items = q.data ?? [];
  return (
    <View style={{ gap: 12 }}>
      <QueryState loading={q.isLoading} error={q.isError} failure={q.error} empty={items.length === 0} emptyIcon="alarm-outline" emptyTitle={t('reminders.empty')} onRetry={() => void q.refetch()}>
        <View style={{ gap: 10 }}>
          {items.map((r) => (
            <RowCard
              key={r.id}
              title={r.title}
              lines={[r.content, `${t('reminders.fires', { when: stampLabel(r.first_fire_at) })}${r.recurrence && r.recurrence.unit ? ` · ${t('reminders.repeats')}` : ''}`]}
              right={<Badge label={t(`reminders.status.${r.status}`)} tone={TONE[r.status] ?? 'neutral'} />}
            />
          ))}
        </View>
      </QueryState>
      {can('remindersCreate') ? <Button label={t('reminders.add')} variant="soft" onPress={() => setAdding(true)} /> : null}
      {adding ? (
        <ReminderSheet
          contactId={contactId}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void qc.invalidateQueries({ queryKey: ['reminders', 'contact', contactId] });
          }}
        />
      ) : null}
    </View>
  );
}

function ReminderSheet({ contactId, onClose, onSaved }: { contactId: string; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation('contactMore');
  const first = quickWhen('tomorrow');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [date, setDate] = useState(first.date);
  const [time, setTime] = useState(first.time);
  const [repeat, setRepeat] = useState<RepeatChoice>('once');
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (when: Date) => {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return createContactReminder(reminderPayload({ contactId, title, content, when, repeat, timezone }));
    },
    onSuccess: onSaved,
    onError: (e: unknown) => {
      const msg = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
      setError(typeof msg === 'string' ? msg : t('reminders.saveFailed'));
    },
  });

  const submit = () => {
    if (!title.trim()) return setError(t('reminders.titleRequired'));
    const when = parseWhen(date, time);
    if (!when) return setError(t('reminders.whenInvalid'));
    setError(null);
    save.mutate(when);
  };

  const pick = (kind: 'tomorrow' | 'week' | 'month') => {
    const w = quickWhen(kind);
    setDate(w.date);
    setTime(w.time);
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('reminders.addTitle')}
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={t('reminders.save')} loading={save.isPending} onPress={submit} />
        </View>
      }
    >
      <View style={{ gap: 14 }}>
        <Field label={t('reminders.titleField')} value={title} onChangeText={setTitle} maxLength={255} />
        <Field label={t('reminders.contentField')} value={content} onChangeText={setContent} multiline maxLength={8000} />
        <View style={styles.wrap}>
          <Chip label={t('reminders.quick.tomorrow')} onPress={() => pick('tomorrow')} />
          <Chip label={t('reminders.quick.week')} onPress={() => pick('week')} />
          <Chip label={t('reminders.quick.month')} onPress={() => pick('month')} />
        </View>
        <View style={styles.row}>
          <View style={{ flex: 3 }}>
            <Field label={t('reminders.date')} value={date} onChangeText={(v) => setDate(maskDate(v))} keyboardType="number-pad" placeholder="dd/mm/aaaa" maxLength={10} />
          </View>
          <View style={{ flex: 2 }}>
            <Field label={t('reminders.time')} value={time} onChangeText={(v) => setTime(maskTime(v))} keyboardType="number-pad" placeholder="09:00" maxLength={5} />
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>{t('reminders.repeatLabel')}</Text>
          <View style={styles.wrap}>
            {REPEAT_CHOICES.map((r) => (
              <Chip key={r} label={t(`reminders.repeat.${r}`)} selected={repeat === r} onPress={() => setRepeat(r)} />
            ))}
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { fontFamily: typography.fontFamilySemiBold, fontSize: 13, color: colors.textMuted },
  error: { fontFamily: typography.fontFamily, fontSize: 13, color: colors.dangerText },
});
