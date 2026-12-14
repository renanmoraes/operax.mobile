import * as Clipboard from 'expo-clipboard';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import { Button, Card } from '@/src/design-system/ui';
import { colors, typography } from '@/src/design-system/tokens';
import { AuthShell } from '@/src/features/auth/AuthShell';
import { clearPendingEmailCode, pendingEmailCode, waitForEmailCode } from '@/src/features/auth/emailCode';

/** O link do e-mail abriu o app sem nenhuma tela pedindo código (a pessoa entra pelo computador, por exemplo). */
export default function EmailCodeScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const [code, setCode] = useState(pendingEmailCode);
  const [copied, setCopied] = useState(false);
  useEffect(() => clearPendingEmailCode, []);
  // Outro e-mail aberto com esta tela na frente: troca o código que está nela.
  useEffect(
    () =>
      waitForEmailCode((next) => {
        setCode(next);
        setCopied(false);
      }),
    [],
  );
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!code) return <Redirect href="/" />;

  return (
    <AuthShell
      onBack={close}
      title={t('code.title')}
      footer={
        <Button
          label={t(copied ? 'code.copied' : 'code.copy')}
          icon={copied ? 'checkmark' : 'copy-outline'}
          onPress={() => void Clipboard.setStringAsync(code).then((ok) => setCopied(ok))}
        />
      }
    >
      <Card style={styles.card}>
        <Text selectable style={styles.code} adjustsFontSizeToFit numberOfLines={1}>
          {code}
        </Text>
      </Card>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', paddingVertical: 28 },
  code: { fontFamily: typography.fontFamilyBold, color: colors.text, fontSize: 44, lineHeight: 54, letterSpacing: 8, fontVariant: ['tabular-nums'] },
});
