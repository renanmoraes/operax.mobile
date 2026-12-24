import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { Chip, SettingsRow } from '@/src/design-system/ui';
import { PINNABLE, type BarItem } from './tabBar';
import { useStaffBar } from './useStaffBar';

/** Nome de cada aba na barra (os mesmos rótulos da barra, com as palavras da empresa). */
const LABEL: Record<BarItem, string> = {
  agenda: 'staff.agenda',
  pdv: 'staff.pos',
  people: 'staff.people',
  notifications: 'staff.notifications',
  serviceOrders: 'staff.serviceOrders',
  stock: 'staff.stock',
  classes: 'staff.classes',
  checkins: 'staff.checkins',
  summary: 'staff.summary',
  kanban: 'staff.kanban',
};

/** Perfil → Barra de baixo: automática ou com uma aba fixada pela pessoa. */
export function BarSettingRow() {
  const { t } = useTranslation(['settings', 'nav']);
  const { available, pinned, setPinned } = useStaffBar();
  const [open, setOpen] = useState(false);
  const name = (i: BarItem): string => String(t(`nav:${LABEL[i]}` as never));
  const options = PINNABLE.filter((i) => available.has(i));
  const pick = (i: BarItem | null) => {
    void setPinned(i);
    setOpen(false);
  };
  return (
    <>
      <SettingsRow
        icon="apps-outline"
        title={t('profile.barTitle')}
        subtitle={pinned && available.has(pinned) ? t('profile.barPinned', { name: name(pinned) }) : t('profile.barAuto')}
        onPress={() => setOpen(true)}
      />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={t('profile.barSheetTitle')}>
        <View style={styles.wrap}>
          <Chip label={t('profile.barAutoChip')} selected={!pinned} onPress={() => pick(null)} />
          {options.map((i) => <Chip key={i} label={name(i)} selected={pinned === i} onPress={() => pick(i)} />)}
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({ wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
