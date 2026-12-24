import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { colors, text } from '@/src/design-system/tokens';
import { Badge, Button, Chip, Field } from '@/src/design-system/ui';
import { useCan } from '@/src/features/auth/useCan';
import { createVehicle, listContactVehicles } from '@/src/shared/api/contact-extras.api';
import { apiMessage } from '@/src/shared/api/pos.api';
import { QueryState, RowCard } from '../parts';

const TYPES = ['car', 'motorcycle', 'truck', 'other'] as const;
type VType = (typeof TYPES)[number];

export function VehiclesSection({ contactId }: { contactId: string }) {
  const { t } = useTranslation('contactMore');
  const can = useCan();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['contact', contactId, 'vehicles'], queryFn: () => listContactVehicles(contactId) });
  const [adding, setAdding] = useState(false);
  const items = q.data ?? [];
  return (
    <View style={{ gap: 12 }}>
      <QueryState loading={q.isLoading} error={q.isError} failure={q.error} empty={items.length === 0} emptyIcon="car-outline" emptyTitle={t('vehicles.empty')} onRetry={() => void q.refetch()}>
        <View style={{ gap: 10 }}>
          {items.map((v) => (
            <RowCard
              key={v.id}
              title={v.plate}
              lines={[[v.brand, v.model].filter(Boolean).join(' '), [v.year, v.color].filter(Boolean).join(' · ')]}
              right={<Badge label={(TYPES as readonly string[]).includes(v.vehicle_type) ? t(`vehicles.types.${v.vehicle_type as VType}`) : v.vehicle_type} />}
            />
          ))}
        </View>
      </QueryState>
      {can('workshop:manage') ? <Button label={t('vehicles.add')} variant="soft" icon="add" onPress={() => setAdding(true)} /> : null}
      {adding ? (
        <VehicleSheet
          contactId={contactId}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void qc.invalidateQueries({ queryKey: ['contact', contactId, 'vehicles'] });
          }}
        />
      ) : null}
    </View>
  );
}

function VehicleSheet({ contactId, onClose, onSaved }: { contactId: string; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation('contactMore');
  const [plate, setPlate] = useState('');
  const [type, setType] = useState<VType>('car');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [color, setColor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => createVehicle({ customer_id: contactId, plate: plate.replace(/\s/g, '').toUpperCase(), vehicle_type: type, ...(brand.trim() ? { brand: brand.trim() } : {}), ...(model.trim() ? { model: model.trim() } : {}), ...(year ? { year: Number(year) } : {}), ...(color.trim() ? { color: color.trim() } : {}) }),
    onSuccess: onSaved,
    onError: (e) => setError(apiMessage(e) ?? t('vehicles.saveFailed')),
  });
  const submit = () => {
    if (plate.replace(/\s/g, '').length < 5) return setError(t('vehicles.plateRequired'));
    if (year && (Number(year) < 1886 || Number(year) > 2100)) return setError(t('vehicles.yearInvalid'));
    setError(null);
    save.mutate();
  };
  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('vehicles.addTitle')}
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={t('vehicles.save')} loading={save.isPending} onPress={submit} />
        </View>
      }
    >
      <View style={{ gap: 14 }}>
        <Field label={t('vehicles.plate')} value={plate} onChangeText={(v) => setPlate(v.toUpperCase())} autoCapitalize="characters" maxLength={16} mono />
        <View style={styles.wrap}>
          {TYPES.map((ty) => <Chip key={ty} label={t(`vehicles.types.${ty}`)} selected={type === ty} onPress={() => setType(ty)} />)}
        </View>
        <Field label={t('vehicles.brand')} value={brand} onChangeText={setBrand} autoCapitalize="words" maxLength={80} />
        <Field label={t('vehicles.model')} value={model} onChangeText={setModel} autoCapitalize="words" maxLength={80} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label={t('vehicles.year')} value={year} onChangeText={(v) => setYear(v.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" maxLength={4} /></View>
          <View style={{ flex: 1 }}><Field label={t('vehicles.color')} value={color} onChangeText={setColor} maxLength={40} /></View>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { ...text.callout, color: colors.dangerText },
});
