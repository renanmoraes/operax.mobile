import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { Avatar, Button, Chip } from '@/src/design-system/ui';
import { colors, radii, typography } from '@/src/design-system/tokens';
import { useAuth } from '@/src/features/auth/AuthContext';
import { PRESENCE_COLOR, presenceOf } from '@/src/features/attendance/presence';
import { initialsOf } from './ConversationCard';
import { activeFilterCount, EMPTY_FILTER, type InboxFilter, type InboxTab } from './filters';
import { useAgentOptions, useQueueOptions, type AgentOption } from './useTeamConversations';

/** Filtros do Atendimento: não lidas, fila e, na aba Equipe, de quem é a conversa. Cada toque já vale na lista. */
export function InboxFilterSheet({
  visible,
  onClose,
  tab,
  value,
  onChange,
}: {
  visible: boolean;
  onClose: () => void;
  tab: InboxTab;
  value: InboxFilter;
  onChange: (f: InboxFilter) => void;
}) {
  const { t } = useTranslation(['inbox', 'attendance']);
  const { user } = useAuth();
  const { agents, loading } = useAgentOptions(visible && tab === 'team');
  const queues = useQueueOptions(visible);
  const count = activeFilterCount(value, tab);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('filter.title')}
      footer={
        <View style={styles.footer}>
          {count > 0 ? <Button label={t('filter.clear')} variant="soft" onPress={() => onChange(EMPTY_FILTER)} style={{ flex: 1 }} /> : null}
          <Button label={t('filter.apply')} onPress={onClose} style={{ flex: 1 }} />
        </View>
      }
    >
      <Text style={styles.label}>{t('filter.reading')}</Text>
      <View style={styles.chips}>
        <Chip label={t('filter.all')} selected={!value.unread} onPress={() => onChange({ ...value, unread: false })} />
        <Chip label={t('filter.unread')} selected={value.unread} onPress={() => onChange({ ...value, unread: true })} />
      </View>

      {queues.length > 0 ? (
        <>
          <Text style={styles.label}>{t('filter.queue')}</Text>
          <View style={styles.chips}>
            <Chip label={t('filter.allQueues')} selected={!value.queue} onPress={() => onChange({ ...value, queue: null })} />
            {queues.map((q) => (
              <Chip key={q.id} label={q.name} selected={value.queue?.id === q.id} onPress={() => onChange({ ...value, queue: { id: q.id, name: q.name } })} />
            ))}
          </View>
        </>
      ) : null}

      {tab === 'team' && (loading || agents.length > 0) ? (
        <>
          <Text style={styles.label}>{t('filter.agent')}</Text>
          <AgentRow name={t('filter.everyone')} selected={!value.agent} onPress={() => onChange({ ...value, agent: null })} />
          {loading ? <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} /> : null}
          {agents.map((a) => (
            <AgentRow
              key={a.id}
              name={a.id === user?.id ? t('filter.me', { name: a.name }) : a.name}
              presence={a.presence}
              selected={value.agent?.id === a.id}
              onPress={() => onChange({ ...value, agent: { id: a.id, name: a.name } })}
            />
          ))}
        </>
      ) : null}
    </BottomSheet>
  );
}

function AgentRow({ name, presence, selected, onPress }: { name: string; presence?: AgentOption['presence']; selected: boolean; onPress: () => void }) {
  const { t } = useTranslation('attendance');
  const state = presence ? presenceOf(presence) : null;
  const chats = presence?.active_conversation_count ?? 0;
  const detail = [state ? t(`presence.${state}`) : null, chats > 0 ? t('transfer.chats', { count: chats }) : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={detail ? `${name}, ${detail}` : name}
      style={({ pressed }) => [styles.row, selected && styles.rowOn, pressed && { opacity: 0.8 }]}
    >
      {presence === undefined ? (
        <View style={styles.everyone}>
          <Ionicons name="people" size={18} color={colors.primary} />
        </View>
      ) : (
        <View>
          <Avatar initials={initialsOf(name)} size={38} tone={state === 'online' ? 'soft' : 'neutral'} />
          {state ? <View style={[styles.dot, { backgroundColor: PRESENCE_COLOR[state] }]} /> : null}
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        {detail ? <Text style={styles.detail} numberOfLines={1}>{detail}</Text> : null}
      </View>
      {selected ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: 10 },
  label: { fontFamily: typography.fontFamilySemiBold, fontSize: 13, color: colors.textSoft, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radii.md, backgroundColor: '#f6f8fc' },
  rowOn: { backgroundColor: colors.primaryWash },
  everyone: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryTint },
  dot: { position: 'absolute', right: -1, bottom: -1, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#fff' },
  name: { fontFamily: typography.fontFamilySemiBold, fontSize: 14.5, color: colors.text },
  detail: { fontFamily: typography.fontFamily, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
});
