import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { colors, typography } from '@/src/design-system/tokens';
import { Body, Card, Muted } from '@/src/design-system/ui';
import type { PortalQuote, QuoteChange } from '@/src/shared/api/portal.api';
import { centsToMoney, shortDate } from './format';
import { changeLines, versionStatus } from './quoteChangeText';

function ChangeList({ changes }: { changes: QuoteChange[] }) {
  return (
    <>
      {changes.map((change, i) => (
        <View key={i} style={{ gap: 2 }}>
          <Text style={styles.strong}>{change.description}</Text>
          {changeLines(change).map((line, j) => <Muted key={j}>{line}</Muted>)}
        </View>
      ))}
    </>
  );
}

/** O que mudou desde a versão anterior: fica antes dos itens, porque é o que a pessoa confere para responder de novo. */
export function QuoteWhatChanged({ quote }: { quote: PortalQuote }) {
  const { t } = useTranslation('portal');
  const current = quote.history?.[0];
  const before = current?.previous_total_cents ?? null;
  if (!current?.changes.length || quote.state === 'revising' || quote.state === 'closed') return null;
  return (
    <Card style={{ gap: 10 }}>
      <Text style={styles.eyebrow}>{t('services.whatChanged')}</Text>
      <ChangeList changes={current.changes} />
      {before !== null && current.total_cents !== before ? (
        <Text style={styles.strong}>{t('services.totalChange', { from: centsToMoney(before), to: centsToMoney(current.total_cents) })}</Text>
      ) : null}
    </Card>
  );
}

/** Observações gerais que a empresa escreveu para o cliente. */
export function OrderNotes({ notes }: { notes: PortalQuote['notes'] }) {
  const { t } = useTranslation('portal');
  if (!notes?.length) return null;
  return (
    <Card style={{ gap: 10 }}>
      <Text style={styles.eyebrow}>{t('services.notes')}</Text>
      {notes.map((note, i) => (
        <View key={i} style={{ gap: 2 }}>
          <Body>{note.body}</Body>
          <Muted>{shortDate(note.at)}</Muted>
        </View>
      ))}
    </Card>
  );
}

/** Todas as versões do orçamento, da mais nova para a mais antiga. */
export function QuoteHistory({ quote }: { quote: PortalQuote }) {
  const { t } = useTranslation('portal');
  const history = quote.history ?? [];
  if (history.length < 2) return null;
  return (
    <Card style={{ gap: 14 }}>
      <Text style={styles.eyebrow}>{t('services.history')}</Text>
      {history.map((entry) => (
        <View key={entry.version_no} style={{ gap: 4 }}>
          <View style={styles.between}>
            <Text style={styles.strong}>{t('services.version', { number: entry.version_no })}</Text>
            <Text style={styles.strong}>{centsToMoney(entry.total_cents)}</Text>
          </View>
          <Muted>{[versionStatus(entry, quote.state), shortDate(entry.at)].filter(Boolean).join(' · ')}</Muted>
          <ChangeList changes={entry.changes} />
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: typography.fontFamilyBold, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase', color: colors.textSoft },
  strong: { flexShrink: 1, fontFamily: typography.fontFamilyBold, fontSize: 15, color: colors.text, fontVariant: ['tabular-nums'] },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
});
