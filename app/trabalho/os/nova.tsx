import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KEYBOARD_BEHAVIOR } from '@/src/design-system/keyboard';
import { colors, text } from '@/src/design-system/tokens';
import { Button, Card, Chip, EmptyState, Field, Loading, Muted, Screen, TopBar } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { DEMO_OS_TYPES } from '@/src/features/work/demo';
import { RequirePermission } from '@/src/features/auth/useCan';
import { RowCard } from '@/src/features/contact/parts';
import { getActiveApps } from '@/src/shared/api/attendance.api';
import { listContactVehicles } from '@/src/shared/api/contact-extras.api';
import { listContacts } from '@/src/shared/api/contacts.api';
import { apiMessage } from '@/src/shared/api/pos.api';
import { createServiceOrder, listServiceOrderTypes, type OsPriority } from '@/src/shared/api/service-orders.api';

const PRIORITIES: OsPriority[] = ['low', 'normal', 'high', 'urgent'];

export default function NewOsGuarded() {
  const { t } = useTranslation('work');
  return (
    <RequirePermission need="service_orders:create" title={t('os.createTitle')}>
      <NewOs />
    </RequirePermission>
  );
}

function NewOs() {
  const { t } = useTranslation('work');
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { mode } = useAuth();
  const live = mode === 'live';
  // Aberta pela ficha (`?contactId=&contactName=`): o contato já vem escolhido.
  const params = useLocalSearchParams<{ contactId?: string; contactName?: string }>();
  const [contact, setContact] = useState<{ id: string; name: string } | null>(params.contactId ? { id: params.contactId, name: params.contactName || '—' } : null);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [typeId, setTypeId] = useState<string | null>(null);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<OsPriority>('normal');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const h = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);

  const typesQ = useQuery({ queryKey: ['work', 'os-types', live], queryFn: live ? listServiceOrderTypes : async () => DEMO_OS_TYPES, staleTime: 5 * 60_000 });
  const types = typesQ.data ?? [];
  const chosenType = typeId ?? (types.length === 1 ? types[0].id : null);
  const peopleQ = useQuery({ queryKey: ['work', 'os-people', debounced], queryFn: () => listContacts({ search: debounced, limit: 20 }), enabled: live && !contact && debounced.length >= 2 });
  const appsQ = useQuery({ queryKey: ['active-apps'], queryFn: getActiveApps, enabled: live, staleTime: 10 * 60_000 });
  const workshop = (appsQ.data ?? []).includes('workshop');
  const vehiclesQ = useQuery({ queryKey: ['contact', contact?.id, 'vehicles'], queryFn: () => listContactVehicles(contact!.id), enabled: live && workshop && !!contact });

  const create = useMutation({
    mutationFn: () => createServiceOrder({ type_id: chosenType!, contact_id: contact!.id, title: title.trim(), description: description.trim(), priority, ...(vehicleId ? { vehicle_id: vehicleId } : {}) }),
    onSuccess: (o) => {
      void qc.invalidateQueries({ queryKey: ['work', 'os'] });
      router.replace(`/trabalho/os/${o.id}`);
    },
    onError: (e) => setError(apiMessage(e) ?? t('os.failed')),
  });
  const submit = () => {
    if (!chosenType || !contact || title.trim().length < 2 || description.trim().length < 2) return setError(t('os.createMissing'));
    setError(null);
    if (!live) return router.back();
    create.mutate();
  };

  return (
    <Screen>
      <TopBar title={t('os.createTitle')} onBack={() => router.back()} safe />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={KEYBOARD_BEHAVIOR}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: insets.bottom + 24, maxWidth: 720, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 8 }}>
            <Text style={styles.label}>{t('os.type')}</Text>
            {typesQ.isLoading ? <Loading /> : typesQ.isError ? <EmptyState icon="cloud-offline-outline" title={t('day.loadFailed')} actionLabel={t('day.retry')} onAction={() => void typesQ.refetch()} /> : live && types.length === 0 ? <Muted>{t('os.noTypes')}</Muted> : (
              <View style={styles.wrap}>
                {types.map((ty) => <Chip key={ty.id} label={ty.name} selected={chosenType === ty.id} onPress={() => setTypeId(ty.id)} />)}
              </View>
            )}
          </View>

          <View style={{ gap: 8 }}>
            <Text style={styles.label}>{t('os.contact')}</Text>
            {contact ? (
              <Card style={styles.chosen}>
                <Text style={[styles.body, { flex: 1 }]} numberOfLines={1}>{contact.name}</Text>
                {!params.contactId ? <Button label={t('os.change')} compact variant="ghost" onPress={() => { setContact(null); setVehicleId(null); }} /> : null}
              </Card>
            ) : (
              <>
                <Field label={t('os.contactSearch')} value={search} onChangeText={setSearch} autoCapitalize="words" icon="search-outline" />
                {peopleQ.isFetching ? <Loading /> : (peopleQ.data?.items ?? []).map((p) => (
                  <RowCard key={p.id} title={p.name ?? '—'} lines={[p.phone_e164 ?? null]} onPress={() => setContact({ id: p.id, name: p.name ?? '—' })} />
                ))}
              </>
            )}
          </View>

          {workshop && contact && (vehiclesQ.data ?? []).length ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>{t('os.vehicle')}</Text>
              <View style={styles.wrap}>
                <Chip label={t('os.noVehicle')} selected={!vehicleId} onPress={() => setVehicleId(null)} />
                {(vehiclesQ.data ?? []).map((v) => <Chip key={v.id} label={[v.plate, v.model].filter(Boolean).join(' · ')} selected={vehicleId === v.id} onPress={() => setVehicleId(v.id)} />)}
              </View>
            </View>
          ) : null}

          <Field label={t('os.titleField')} value={title} onChangeText={setTitle} maxLength={200} />
          <Field label={t('os.description')} value={description} onChangeText={setDescription} multiline maxLength={20000} />
          <View style={{ gap: 8 }}>
            <Text style={styles.label}>{t('os.priorityLabel')}</Text>
            <View style={styles.wrap}>
              {PRIORITIES.map((p) => <Chip key={p} label={t(`os.priority.${p}`)} selected={priority === p} onPress={() => setPriority(p)} />)}
            </View>
          </View>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={t('os.create')} loading={create.isPending} onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { ...text.calloutStrong, color: colors.textMuted },
  body: { ...text.body, color: colors.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chosen: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  error: { ...text.callout, color: colors.dangerText },
});
