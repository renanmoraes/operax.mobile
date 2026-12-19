import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { Button, PressableScale } from '@/src/design-system/ui';
import { colors, radii, typography } from '@/src/design-system/tokens';
import { addDaysKey, localDateKey, wallDateLabel } from '@/src/features/agenda/wallClock';
import i18n, { locale } from '@/src/i18n';

/** Três semanas à frente: o servidor aceita até 90 dias, mas quem perdeu o treino remarca para os próximos dias. */
const DAYS = 21;

export const shortDay = (k: string) => wallDateLabel(k, locale(), { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');

/** O dia para a frase ("hoje", "amanhã" ou "qua, 16/12"). `today` é o dia da empresa, quando o servidor informou. */
export function dayInSentence(k: string, today = localDateKey()): string {
  if (k === today) return i18n.t('fitness:moveDay.today');
  if (k === addDaysKey(today, 1)) return i18n.t('fitness:moveDay.tomorrow');
  return shortDay(k);
}

/** Folha de baixo para escolher o novo dia do treino. O dia atual aparece marcado e não pode ser escolhido. Use um `key` novo a cada abertura: a escolha volta vazia. */
export function MoveDaySheet({
  visible,
  current,
  today = localDateKey(),
  taken,
  until,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  /** Dia em que o treino está hoje (AAAA-MM-DD). */
  current: string;
  /** Hoje no fuso da empresa (o servidor confere a data por ele); sem ele, o dia do aparelho. */
  today?: string;
  /** Dias em que este treino já está marcado (treino que se repete): não dá para juntar dois no mesmo dia. */
  taken?: (day: string) => boolean;
  /** Último dia que pode receber o treino (fim do período da série); os seguintes não aparecem. */
  until?: string;
  busy: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (date: string) => void;
}) {
  const { t } = useTranslation('fitness');
  const [picked, setPicked] = useState<string | null>(null);
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDaysKey(today, i)).filter((k) => !until || k <= until), [today, until]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('moveDay.title')}
      footer={
        <Button
          label={picked ? t('moveDay.confirm', { day: dayInSentence(picked, today) }) : t('moveDay.pick')}
          variant="impact"
          icon="calendar"
          disabled={!picked || busy}
          loading={busy}
          onPress={() => picked && onConfirm(picked)}
        />
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripIn}>
        {days.map((k) => {
          const on = k === picked;
          const isCurrent = k === current;
          const busyDay = !isCurrent && !!taken?.(k);
          return (
            <PressableScale
              key={k}
              disabled={isCurrent || busyDay || busy}
              onPress={() => setPicked(k)}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: isCurrent || busyDay }}
              accessibilityLabel={`${wallDateLabel(k, locale(), { weekday: 'long', day: 'numeric', month: 'long' })}${isCurrent ? `, ${t('moveDay.currentA11y')}` : busyDay ? `, ${t('moveDay.takenA11y')}` : ''}`}
              style={[styles.day, isCurrent && styles.dayCurrent, busyDay && styles.dayTaken, on && styles.dayOn]}
            >
              <Text style={[styles.dayTop, on && styles.onText]}>{k === today ? t('sheet.today') : wallDateLabel(k, locale(), { weekday: 'short' }).replace('.', '')}</Text>
              <Text style={[styles.dayNum, on && styles.onNum]}>{Number(k.slice(8, 10))}</Text>
              {isCurrent ? <View style={styles.dot} /> : null}
            </PressableScale>
          );
        })}
      </ScrollView>
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  strip: { marginHorizontal: -20 },
  stripIn: { gap: 8, paddingHorizontal: 20, paddingVertical: 4 },
  day: { width: 58, height: 70, borderRadius: radii.lg, backgroundColor: colors.pageBg, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dayCurrent: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.border, borderStyle: 'dashed' },
  dayOn: { backgroundColor: colors.chromeNavy },
  dayTaken: { opacity: 0.4 },
  dayTop: { fontFamily: typography.fontFamilyMedium, fontSize: 11.5, color: colors.textMuted, textTransform: 'capitalize' },
  dayNum: { fontFamily: typography.fontFamilySemiBold, fontSize: 19, color: colors.text, fontVariant: ['tabular-nums'] },
  onText: { color: colors.cardBg, opacity: 0.85 },
  onNum: { color: colors.cardBg },
  error: { marginTop: 14, fontFamily: typography.fontFamilyMedium, fontSize: 13.5, lineHeight: 19, color: colors.danger },
  dot: { position: 'absolute', bottom: 7, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.textMuted },
});
