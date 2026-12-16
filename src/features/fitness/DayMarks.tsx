import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, typography } from '@/src/design-system/tokens';
import { legendOf, MAX_MARKS, SPORT_COLORS, type DayMark, type MarkState } from './weekMarks';

const SIZE = 8;

/** Uma marca: a cor é o esporte, a forma é o estado (ver `weekMarks.ts`). */
function Mark({ color, state }: { color: string; state: MarkState }) {
  switch (state) {
    case 'done':
      return <View style={[styles.dot, { backgroundColor: color }]} />;
    case 'planned':
      return <View style={[styles.dot, styles.ring, { borderColor: color }]} />;
    case 'missed':
      return <View style={[styles.dot, styles.ring, { borderColor: color, opacity: 0.35 }]} />;
    case 'extra':
      return <View style={[styles.diamond, { backgroundColor: color }]} />;
    case 'booking':
      return <View style={[styles.square, { backgroundColor: color }]} />;
    case 'bookingPending':
      return <View style={[styles.square, styles.ring, { borderColor: color }]} />;
  }
}

/**
 * Marcas embaixo do número do dia. No dia escolhido (fundo azul) elas ficam numa cápsula branca, para a cor do esporte
 * continuar aparecendo. Sem marca, ocupa o mesmo espaço (os dias não pulam de altura).
 */
export function DayMarks({ marks, onDark = false }: { marks: DayMark[]; onDark?: boolean }) {
  const over = marks.length > MAX_MARKS;
  const shown = over ? marks.slice(0, MAX_MARKS - 1) : marks;
  return (
    <View style={[styles.row, onDark && marks.length > 0 && styles.capsule]}>
      {shown.map((m, i) => (
        <Mark key={i} color={SPORT_COLORS[m.sport]} state={m.state} />
      ))}
      {over ? <Text style={styles.more}>+{marks.length - shown.length}</Text> : null}
    </View>
  );
}

/** Legenda curta embaixo da faixa: só os esportes e os estados que aparecem nesta semana. */
export function WeekMarksLegend({ marks }: { marks: DayMark[] }) {
  const { t } = useTranslation('fitness');
  const { sports, states } = legendOf(marks);
  if (!sports.length && !states.length) return null;
  const sample: Record<(typeof states)[number], MarkState> = { done: 'done', planned: 'planned', extra: 'extra', booking: 'booking' };
  return (
    <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sports.map((s) => (
        <View key={s} style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: SPORT_COLORS[s] }]} />
          <Text style={styles.legendText}>{t(`weekMarks.sport.${s}`)}</Text>
        </View>
      ))}
      {sports.length && states.length ? <View style={styles.legendSep} /> : null}
      {states.map((s) => (
        <View key={s} style={styles.legendItem}>
          <Mark color={s === 'booking' ? SPORT_COLORS.agenda : colors.textMuted} state={sample[s]} />
          <Text style={styles.legendText}>{t(`weekMarks.state.${s}`)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Texto para o leitor de tela: "2 planejados, 1 feito, 1 extra, 1 agendamento". */
export function useMarksA11y() {
  const { t } = useTranslation('fitness');
  return (marks: DayMark[]) => {
    const count = (st: MarkState[]) => marks.filter((m) => st.includes(m.state)).length;
    const parts = [
      [count(['done']), 'done'],
      [count(['planned', 'missed']), 'planned'],
      [count(['extra']), 'extra'],
      [count(['booking', 'bookingPending']), 'booking'],
    ] as const;
    return parts
      .filter(([n]) => n > 0)
      .map(([n, k]) => t(`weekMarks.a11y.${k}`, { count: n }))
      .join(', ');
  };
}

const styles = StyleSheet.create({
  row: { height: 12, marginTop: 3, paddingHorizontal: 3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  capsule: { borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.96)' },
  dot: { width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  ring: { borderWidth: 1.6, backgroundColor: 'transparent' },
  diamond: { width: SIZE - 1, height: SIZE - 1, borderRadius: 1, transform: [{ rotate: '45deg' }] },
  square: { width: SIZE - 0.5, height: SIZE - 0.5, borderRadius: 1.5 },
  more: { fontFamily: typography.fontFamilyBold, fontSize: 9, lineHeight: 11, color: colors.textMuted },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6, marginTop: 10, paddingHorizontal: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontFamily: typography.fontFamilyMedium, fontSize: 11.5, color: colors.textMuted },
  legendSep: { width: 1, height: 12, backgroundColor: colors.border },
});
