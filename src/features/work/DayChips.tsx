import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Chip } from '@/src/design-system/ui';
import { addDaysKey, localDateKey } from '@/src/features/agenda/wallClock';

/** Ontem, hoje e amanhã (ou só ontem e hoje). Devolve a data em "aaaa-mm-dd". */
export function DayChips({ value, onChange, future = false }: { value: string; onChange: (key: string) => void; future?: boolean }) {
  const { t } = useTranslation('work');
  const today = localDateKey();
  const days: [string, string][] = [
    [addDaysKey(today, -1), t('day.yesterday')],
    [today, t('day.today')],
    ...(future ? [[addDaysKey(today, 1), t('day.tomorrow')] as [string, string]] : []),
  ];
  return (
    <View style={styles.row}>
      {days.map(([key, label]) => (
        <Chip key={key} label={label} selected={value === key} onPress={() => onChange(key)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' } });
