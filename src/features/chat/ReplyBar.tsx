import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, shadows } from '@/src/design-system/tokens';
import type { ApiReplyPreview } from '@/src/shared/api/conversations.api';
import { ReplyQuote } from './ReplyQuote';
import { describeReplyPreview, type ReplyPreviewContext, type Translate } from './replyPreview';

/**
 * Barra "Respondendo a…" logo acima do campo de mensagem: mostra a mensagem escolhida (a mesma citação que vai
 * aparecer no balão) e o X cancela. Fica colada no campo e sai junto quando a mensagem é enviada.
 */
export function ReplyBar({ reply, context, onCancel }: { reply: ApiReplyPreview; context: ReplyPreviewContext; onCancel: () => void }) {
  const { t } = useTranslation('inbox');
  const view = describeReplyPreview(reply, context, t as unknown as Translate);
  return (
    <View style={styles.bar}>
      <View style={styles.quote}>
        <ReplyQuote reply={reply} context={context} flush accessibilityLabel={t('reply.replyingTo', { author: view.author }) + `: ${view.line}`} />
      </View>
      <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel={t('reply.cancel')} hitSlop={6} style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}>
        <Ionicons name="close" size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 12,
    paddingRight: 6,
    paddingTop: 10,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    backgroundColor: colors.cardBg,
    ...shadows.nav,
  },
  quote: { flex: 1, minWidth: 0 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
