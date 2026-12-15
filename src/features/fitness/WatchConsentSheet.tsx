import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { Button } from '@/src/design-system/ui';
import { colors, radii, typography } from '@/src/design-system/tokens';
import { WEB_APP_URL } from '@/src/shared/config';

/**
 * Versão do texto abaixo, escrito para a Zepp. É a mesma do portal (`ConsentimentoRelogioSheet.tsx`) e da
 * `consentVersion` do provedor no backend, que só aceita a versão atual. Mudou o texto, muda nos três.
 */
export const WATCH_CONSENT_VERSION = 'zepp-2026-12-14';

/** Antes de conectar um relógio que exige consentimento (Zepp): o que a empresa passa a ver e o aceite do aluno. */
export function WatchConsentSheet({
  visible,
  label,
  company,
  busy,
  error,
  onClose,
  onAccept,
}: {
  visible: boolean;
  label: string;
  company: string;
  busy: boolean;
  error?: string | null;
  onClose: () => void;
  onAccept: (version: string) => void;
}) {
  const { t } = useTranslation('fitness');
  const [agreed, setAgreed] = useState(false);
  return (
    <BottomSheet
      visible={visible}
      onClose={busy ? () => undefined : onClose}
      title={t('consent.title', { name: label })}
      footer={<Button label={t('consent.accept')} variant="impact" icon="link" disabled={!agreed || busy} loading={busy} onPress={() => onAccept(WATCH_CONSENT_VERSION)} />}
    >
      <Text style={styles.body}>{t('consent.data', { company })}</Text>
      <Text style={[styles.body, { marginTop: 10 }]}>{t('consent.keep')}</Text>
      <Pressable onPress={() => setAgreed((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} style={styles.check}>
        <View style={[styles.box, agreed && styles.boxOn]}>{agreed ? <Ionicons name="checkmark" size={15} color={colors.cardBg} /> : null}</View>
        <Text style={styles.checkText}>{t('consent.agree', { company })}</Text>
      </Pressable>
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
      <View style={styles.links}>
        <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(`${WEB_APP_URL}/politica-privacidade`)}>{t('consent.operaxPrivacy')}</Text>
        <Text style={styles.sep}>·</Text>
        <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL('https://www.zepp.com/privacy-policy')}>{t('consent.zeppPrivacy')}</Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { fontFamily: typography.fontFamily, fontSize: 14.5, lineHeight: 21, color: colors.text },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, padding: 14, borderRadius: radii.lg - 4, backgroundColor: colors.primarySoft },
  box: { width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: colors.textMuted, backgroundColor: colors.cardBg, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.chromeNavy, borderColor: colors.chromeNavy },
  checkText: { flex: 1, fontFamily: typography.fontFamilyMedium, fontSize: 14, lineHeight: 20, color: colors.text },
  error: { marginTop: 12, fontFamily: typography.fontFamilyMedium, fontSize: 13.5, lineHeight: 19, color: colors.danger },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 14 },
  link: { fontFamily: typography.fontFamilyMedium, fontSize: 12.5, color: colors.textMuted, textDecorationLine: 'underline' },
  sep: { fontSize: 12.5, color: colors.textMuted },
});
