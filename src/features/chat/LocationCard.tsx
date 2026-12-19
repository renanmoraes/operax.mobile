import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, shadows, text, typography } from '@/src/design-system/tokens';
import { type BubbleA11y, MEDIA_WIDTH, type MessageStatus, MessageMeta } from './MessageParts';
import { mapsUrl, type MessageLocation } from './location';

/** Localização enviada na conversa: o lugar em destaque e um toque abre o mapa do aparelho. */
export function LocationCard({
  location,
  at,
  mine,
  status,
  quote,
  onLongPress,
  a11y,
}: {
  location: MessageLocation;
  at: string;
  mine: boolean;
  status?: MessageStatus;
  quote?: ReactNode;
  onLongPress?: () => void;
  a11y?: BubbleA11y;
}) {
  const { t } = useTranslation('inbox');
  const coords = `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`;
  const title = location.name || location.address || coords;
  const detail = location.name ? location.address : null;
  return (
    <Pressable
      onPress={() => void Linking.openURL(mapsUrl(location))}
      onLongPress={onLongPress}
      delayLongPress={380}
      accessibilityRole="link"
      accessibilityLabel={t('location.a11y', { place: detail ? `${title}, ${detail}` : title })}
      {...a11y}
      style={({ pressed }) => [styles.card, mine ? { borderBottomRightRadius: 8 } : { borderBottomLeftRadius: 8 }, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.head}>
        <View style={styles.badge}>
          <Ionicons name="location" size={13} color="#fff" />
        </View>
        <Text style={styles.headText}>{t('location.title')}</Text>
      </View>
      <View style={styles.body}>
        {quote ? <View style={styles.quote}>{quote}</View> : null}
        <Text style={styles.place} numberOfLines={2}>{title}</Text>
        {detail ? <Text style={styles.address} numberOfLines={3}>{detail}</Text> : null}
        <View style={styles.foot}>
          <Ionicons name="open-outline" size={13} color={colors.textSoft} />
          <Text style={styles.open}>{t('location.open')}</Text>
          <View style={{ marginLeft: 'auto' }}>
            <MessageMeta at={at} mine={mine} status={status} tone="onBubbleTheirs" />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: MEDIA_WIDTH, borderRadius: 20, backgroundColor: colors.cardBg, overflow: 'hidden', ...shadows.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: colors.track },
  badge: { width: 22, height: 22, borderRadius: 7, backgroundColor: colors.chromeNavySoft, alignItems: 'center', justifyContent: 'center' },
  headText: { ...text.captionStrong, color: colors.chromeNavySoft },
  body: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 },
  quote: { marginBottom: 8 },
  place: { fontFamily: typography.fontFamilySemiBold, fontSize: 15, lineHeight: 21, color: colors.text },
  address: { ...text.caption, color: colors.textSoft, marginTop: 2 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  open: { ...text.captionStrong, color: colors.textSoft },
});
