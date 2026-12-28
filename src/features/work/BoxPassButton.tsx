import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { showDialog } from '@/src/design-system/Dialog';
import { QrCode } from '@/src/design-system/QrCode';
import { colors, text } from '@/src/design-system/tokens';
import { Button } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { useCan } from '@/src/features/auth/useCan';
import { instantClock } from '@/src/features/agenda/wallClock';
import { issueBoxPass, type BoxPass } from '@/src/shared/api/fitness-staff.api';
import { apiMessage } from '@/src/shared/api/pos.api';

/**
 * "Liberar hoje" do Mural do box: o instrutor toca e mostra o QR para quem chegou sem check-in automático
 * (Wellhub, ou check-in da TotalPass que não chegou). Vale para um celular, só hoje.
 */
export function BoxPassButton() {
  const { t } = useTranslation('work');
  const can = useCan();
  const { mode } = useAuth();
  const [pass, setPass] = useState<BoxPass | null>(null);
  const issue = useMutation({
    mutationFn: () => (mode === 'live' ? issueBoxPass() : Promise.resolve({ url: 'https://app.operax.digital/box/demo', expires_at: new Date(Date.now() + 8 * 3600_000).toISOString() })),
    onSuccess: setPass,
    // Sem resposta do servidor é a conexão, não o Mural desligado.
    onError: (e) => void showDialog({ title: apiMessage(e) ?? t((e as { response?: unknown } | null)?.response ? 'boxPass.failed' : 'boxPass.offline'), tone: 'warn' }),
  });
  if (!can('boxPass')) return null;
  return (
    <>
      <Button label={t('boxPass.button')} variant="soft" icon="qr-code-outline" loading={issue.isPending} onPress={() => issue.mutate()} />
      <BottomSheet visible={Boolean(pass)} onClose={() => setPass(null)} title={t('boxPass.title')}>
        {pass ? (
          <View style={styles.body}>
            <Text style={styles.hint}>{t('boxPass.body', { time: instantClock(pass.expires_at) })}</Text>
            <View style={styles.qr}><QrCode value={pass.url} size={248} accessibilityLabel={t('boxPass.qrA11y')} /></View>
            <Button label={t('boxPass.done')} variant="soft" onPress={() => setPass(null)} />
          </View>
        ) : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 12 },
  hint: { ...text.body, color: colors.text },
  qr: { alignSelf: 'center', padding: 12, borderRadius: 16, backgroundColor: '#fff' },
});
