import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { GLASS_TAB_BAR_SPACE } from '@/src/design-system/GlassTabBar';
import { colors } from '@/src/design-system/tokens';
import { onQueueChange, pendingCount } from './resultsQueue';

/** Quantos treinos esperam para subir, logo acima da barra de baixo. A falta de internet em si é da faixa do topo (`OfflineBanner`). */
export function OfflineBar() {
  const { t } = useTranslation('fitness');
  const insets = useSafeAreaInsets();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let alive = true;
    const refresh = () => void pendingCount().then((n) => alive && setPending(n)).catch(() => undefined);
    refresh();
    const off = onQueueChange(refresh);
    // A fila também esvazia por envio (não passa por `write` de quem guardou): confere de tempos em tempos.
    const timer = setInterval(refresh, 15_000);
    return () => {
      alive = false;
      off();
      clearInterval(timer);
    };
  }, []);

  if (!pending) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + GLASS_TAB_BAR_SPACE - 12, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.warnSoft, borderWidth: 1, borderColor: colors.warn }}>
        <Ionicons name="cloud-upload-outline" size={16} color={colors.warn} />
        <Text style={{ color: colors.warn, fontFamily: 'Inter_600SemiBold', fontSize: 12.5, flexShrink: 1 }}>{t('offline.pending', { count: pending })}</Text>
      </View>
    </View>
  );
}
