import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { colors, radii, text, typography } from '@/src/design-system/tokens';
import { Button, EmptyState, Field, IconButton, Loading, Muted, Screen, TopBar } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { RequirePermission, useCan } from '@/src/features/auth/useCan';
import { RowCard } from '@/src/features/contact/parts';
import { ScannerModal } from '@/src/features/pos/ScannerModal';
import { countAdjustment, qtyFromInput } from '@/src/features/work/stock';
import { decimalSepOf } from '@/src/shared/format/parseDecimal';
import { locale } from '@/src/i18n';
import { apiMessage } from '@/src/shared/api/pos.api';
import { postCountAdjustment, searchBalances, type StockBalance } from '@/src/shared/api/stock.api';

const qty = (v: string) => Number(v).toLocaleString(locale(), { maximumFractionDigits: 3 });

const DEMO: StockBalance[] = [
  { id: 'b1', variant_id: 'v1', location_id: 'l1', lot_id: null, item_name: 'Whey 900 g baunilha', sku: 'WHEY-900-BAU', barcode: '7891234567895', location_name: 'Loja', lot_code: null, on_hand_quantity: '14', reserved_quantity: '2', available_quantity: '12' },
  { id: 'b2', variant_id: 'v1', location_id: 'l2', lot_id: null, item_name: 'Whey 900 g baunilha', sku: 'WHEY-900-BAU', barcode: '7891234567895', location_name: 'Depósito', lot_code: null, on_hand_quantity: '40', reserved_quantity: '0', available_quantity: '40' },
];

/** Estoque no celular: achar o produto pelo nome ou pelo código de barras, ver o saldo de cada local e lançar a contagem. */
export default function StockScreenGuarded() {
  const { t } = useTranslation('work');
  return (
    <RequirePermission need="inventory:read" title={t('stock.title')}>
      <StockScreen />
    </RequirePermission>
  );
}

function StockScreen() {
  const { t } = useTranslation('work');
  const insets = useSafeAreaInsets();
  const { mode } = useAuth();
  const live = mode === 'live';
  const can = useCan();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [scanning, setScanning] = useState(false);
  const [counting, setCounting] = useState<StockBalance | null>(null);
  useEffect(() => {
    const h = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);
  const q = useQuery({
    queryKey: ['work', 'stock', mode, debounced],
    enabled: debounced.length >= 2,
    queryFn: () => (live ? searchBalances(debounced) : Promise.resolve(DEMO)),
  });
  const items = q.data ?? [];

  return (
    <Screen>
      <TopBar title={t('stock.title')} onBack={() => router.back()} safe right={<IconButton icon="barcode-outline" accessibilityLabel={t('stock.scan')} onPress={() => setScanning(true)} />} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: insets.bottom + 24, maxWidth: 720, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <TextInput value={search} onChangeText={setSearch} placeholder={t('stock.search')} placeholderTextColor={colors.textMuted} style={styles.search} accessibilityLabel={t('stock.search')} autoCorrect={false} />
        {debounced.length < 2 ? (
          <View style={{ gap: 12 }}>
            <EmptyState icon="cube-outline" title={t('stock.start')} />
            <Button label={t('stock.scan')} icon="barcode-outline" onPress={() => setScanning(true)} />
          </View>
        ) : q.isLoading ? <Loading /> : q.isError ? <EmptyState icon="cloud-offline-outline" title={t('day.loadFailed')} actionLabel={t('day.retry')} onAction={() => void q.refetch()} /> : items.length === 0 ? (
          <EmptyState icon="search-outline" title={t('stock.empty')} />
        ) : (
          items.map((b) => (
            <RowCard
              key={b.id}
              title={b.item_name}
              lines={[[b.location_name, b.lot_code ? t('stock.lot', { lot: b.lot_code }) : null].filter(Boolean).join(' · '), t('stock.balance', { onHand: qty(b.on_hand_quantity), available: qty(b.available_quantity) }), [b.sku, b.barcode].filter(Boolean).join(' · ')]}
              onPress={can('inventory:manage') ? () => setCounting(b) : undefined}
            />
          ))
        )}
      </ScrollView>
      <ScannerModal
        visible={scanning}
        title={t('stock.title')}
        hint={t('stock.scanHint')}
        count={0}
        feedback={null}
        onClose={() => setScanning(false)}
        onCode={(code) => {
          setScanning(false);
          setSearch(code);
          setDebounced(code);
        }}
      />
      {counting ? <CountSheet balance={counting} live={live} onClose={() => setCounting(null)} /> : null}
    </Screen>
  );
}

function CountSheet({ balance, live, onClose }: { balance: StockBalance; live: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation('work');
  const qc = useQueryClient();
  const [counted, setCounted] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [base] = useState(() => `mobile-count-${balance.id}-${Date.now()}`);
  const n = qtyFromInput(counted, decimalSepOf(i18n.language));
  const adj = n == null ? null : countAdjustment(balance.on_hand_quantity, n);
  const save = useMutation({
    mutationFn: async () => {
      if (!live || n == null) return;
      // O saldo da lista pode ter mudado (venda no PDV, outra contagem): a diferença sai do saldo de agora.
      const fresh = (await searchBalances(balance.sku || balance.barcode || balance.item_name)).find((x) => x.id === balance.id);
      if (!fresh) throw new Error('stale');
      const movement = countAdjustment(fresh.on_hand_quantity, n);
      if (!movement) return;
      // Mesma contagem reenviada (resposta perdida) não lança duas vezes.
      await postCountAdjustment({ balance: fresh, movement, idempotencyKey: `${base}-${n}` });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['work', 'stock'] });
      onClose();
    },
    onError: (e) => {
      void qc.invalidateQueries({ queryKey: ['work', 'stock'] });
      setError(apiMessage(e) ?? t('stock.failed'));
    },
  });
  const submit = () => {
    if (n == null) return setError(t('stock.qtyInvalid'));
    if (!adj) return onClose();
    setError(null);
    save.mutate();
  };
  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('stock.countTitle')}
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={adj ? t('stock.saveCount') : t('stock.matches')} loading={save.isPending} onPress={submit} />
        </View>
      }
    >
      <View style={{ gap: 12 }}>
        <Text style={styles.name}>{balance.item_name}</Text>
        <Muted>{`${balance.location_name} · ${t('stock.systemSays', { qty: qty(balance.on_hand_quantity) })}`}</Muted>
        <Field label={t('stock.counted')} value={counted} onChangeText={setCounted} keyboardType="decimal-pad" />
        {adj ? <Muted>{adj.type === 'adjustment_in' ? t('stock.willAdd', { qty: qty(String(adj.quantity)) }) : t('stock.willRemove', { qty: qty(String(adj.quantity)) })}</Muted> : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  search: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.control, paddingHorizontal: 14, paddingVertical: 11, fontFamily: typography.fontFamily, fontSize: 15, color: colors.text, backgroundColor: colors.cardBg },
  name: { ...text.bodyStrong, color: colors.text },
  error: { ...text.callout, color: colors.dangerText },
});
