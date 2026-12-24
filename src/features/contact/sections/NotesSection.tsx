import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { colors, typography } from '@/src/design-system/tokens';
import { Badge, Button, Field, Muted } from '@/src/design-system/ui';
import { useCan } from '@/src/features/auth/useCan';
import { addInternalNote } from '@/src/shared/api/contact-extras.api';
import { getContactChatPreview } from '@/src/shared/api/contacts.api';
import { listConversations } from '@/src/shared/api/conversations.api';
import { stampLabel } from '../format';
import { QueryState, RowCard } from '../parts';

export function NotesSection({ contactId }: { contactId: string }) {
  const { t } = useTranslation('contact');
  const can = useCan();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['contact', contactId, 'preview'], queryFn: () => getContactChatPreview(contactId) });
  // A nota mora numa conversa: a nova entra na conversa mais recente do contato.
  const convQ = useQuery({
    queryKey: ['contact', contactId, 'conversations'],
    queryFn: () => listConversations({ contact_id: contactId, limit: 50, sort_by: 'recent' }),
    enabled: can('comment'),
  });
  const latest = (convQ.data?.data ?? [])[0] as { id: string } | undefined;
  const [adding, setAdding] = useState(false);
  const notes = q.data?.operator_notes ?? [];
  return (
    <View style={{ gap: 12 }}>
      <QueryState loading={q.isLoading} error={q.isError} failure={q.error} empty={notes.length === 0} emptyIcon="document-text-outline" emptyTitle={t('notes.empty')} onRetry={() => void q.refetch()}>
        <View style={{ gap: 10 }}>
          {notes.map((n) => (
            <RowCard
              key={n.id}
              title={n.body}
              lines={[[n.author_name ? t('notes.by', { name: n.author_name }) : null, stampLabel(n.created_at)].filter(Boolean).join(' · ')]}
              accessibilityLabel={`${n.body}. ${t('notes.openConversation')}`}
              onPress={n.conversation_id ? () => router.push(`/conversation/${n.conversation_id}`) : undefined}
              right={n.is_global ? <Badge label={t('notes.global')} tone="primary" /> : undefined}
            />
          ))}
        </View>
      </QueryState>
      {can('comment') && latest ? <Button label={t('notes.add')} variant="soft" onPress={() => setAdding(true)} /> : null}
      {can('comment') && convQ.isSuccess && !latest ? <Muted style={{ textAlign: 'center' }}>{t('notes.needsConversation')}</Muted> : null}
      {adding && latest ? (
        <NoteSheet
          conversationId={latest.id}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void qc.invalidateQueries({ queryKey: ['contact', contactId, 'preview'] });
          }}
        />
      ) : null}
    </View>
  );
}

function NoteSheet({ conversationId, onClose, onSaved }: { conversationId: string; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation('contact');
  const [body, setBody] = useState('');
  const [global, setGlobal] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => addInternalNote(conversationId, body.trim(), global),
    onSuccess: onSaved,
    onError: () => setError(t('notes.saveFailed')),
  });
  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('notes.addTitle')}
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={t('notes.save')} loading={save.isPending} disabled={!body.trim()} onPress={() => { setError(null); save.mutate(); }} />
        </View>
      }
    >
      <View style={{ gap: 14 }}>
        <Field label={t('notes.body')} value={body} onChangeText={setBody} multiline maxLength={4000} />
        <View style={styles.row}>
          <Text style={styles.label}>{global ? t('notes.globalSwitch') : t('notes.privateNote')}</Text>
          <Switch value={global} onValueChange={setGlobal} accessibilityLabel={t('notes.globalSwitch')} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { flex: 1, fontFamily: typography.fontFamily, fontSize: 14, color: colors.text },
  error: { fontFamily: typography.fontFamily, fontSize: 13, color: colors.dangerText },
});
