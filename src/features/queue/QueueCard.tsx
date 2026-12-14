import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Button, Card, Muted } from '@/src/design-system/ui';
import { initialsOf } from '@/src/features/inbox/ConversationCard';
import { colors, typography } from '@/src/design-system/tokens';
import type { Conversation } from '@/src/mocks/data';
import { channelName } from '@/src/features/attendance/channels';

/** Quem espera na fila, com o botão de assumir. Tocar no cartão abre a conversa para ler antes de assumir. */
export function QueueCard({ item, claiming, onClaim, onOpen }: { item: Conversation; claiming?: boolean; onClaim?: () => void; onOpen: () => void }) {
  const { t } = useTranslation('inbox');
  return (
    <Card style={styles.item} onPress={onOpen} accessibilityLabel={t('queue.open', { name: item.contactName })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar initials={initialsOf(item.contactName)} size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.name} numberOfLines={1}>{item.contactName}</Text>
            <Muted style={{ fontSize: 12 }}>{item.updatedAt}</Muted>
          </View>
          <Muted numberOfLines={1} style={{ marginTop: 2 }}>{item.lastMessage}</Muted>
        </View>
      </View>
      <View style={styles.itemFoot}>
        <Badge label={`${item.queue} · ${channelName(item.channel)}`} />
        {onClaim ? <Button label={t('queue.claim')} compact loading={claiming} disabled={claiming} onPress={onClaim} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  item: { padding: 14, gap: 12 },
  itemFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontFamily: typography.fontFamilyBold, fontSize: 15, color: colors.text },
});
