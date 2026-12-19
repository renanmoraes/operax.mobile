import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { ComponentProps, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, text } from '@/src/design-system/tokens';
import { getSignedMediaUrl } from '@/src/shared/api/media.api';
import type { ApiReplyPreview } from '@/src/shared/api/conversations.api';
import { describeReplyPreview, type ReplyPreviewContext, type ReplyPreviewKind, type Translate } from './replyPreview';

type IconName = ComponentProps<typeof Ionicons>['name'];

const KIND_ICON: Partial<Record<ReplyPreviewKind, IconName>> = {
  image: 'camera-outline',
  audio: 'mic-outline',
  video: 'videocam-outline',
  sticker: 'happy-outline',
  document: 'document-text-outline',
  location: 'location-outline',
  contact: 'person-outline',
  deleted: 'ban-outline',
  unavailable: 'return-up-back-outline',
};

const THUMB = 48;

/** Miniatura da foto citada: o servidor manda só o id da mídia, e o link assinado é buscado (e guardado) como no balão da foto. */
function QuoteThumb({ mediaId }: { mediaId: string }) {
  const [failed, setFailed] = useState(false);
  const signed = useQuery({
    queryKey: ['media-url', mediaId],
    queryFn: () => getSignedMediaUrl(mediaId),
    // O link assinado vence em 5 minutos: guardado por mais tempo, a miniatura voltaria quebrada.
    staleTime: 4 * 60_000,
    // Miniatura é enfeite: sem o link, a citação fica só com o texto, sem tentar de novo.
    retry: false,
  });
  const uri = typeof signed.data === 'string' && signed.data ? signed.data : null;
  if (!uri || failed) return null;
  return <Image source={{ uri }} style={styles.thumb} contentFit="cover" onError={() => setFailed(true)} accessible={false} />;
}

/**
 * Mensagem que foi respondida com o "responder" do WhatsApp: quem escreveu, o texto (ou o tipo: Foto, Áudio…) e a
 * miniatura da foto. No balão fica no alto; na barra "Respondendo a" do campo de mensagem tem o mesmo desenho.
 * `onDark` é para o balão azul da equipe. Com `onPress` (e uma mensagem disponível), o toque leva até a original.
 * A área tem pelo menos 44 px de altura para o toque no celular.
 */
export function ReplyQuote({
  reply,
  context,
  onDark = false,
  onPress,
  onLongPress,
  flush = false,
  accessibilityLabel,
}: {
  reply: ApiReplyPreview;
  context: ReplyPreviewContext;
  onDark?: boolean;
  onPress?: (messageId: string) => void;
  /** Toque longo em cima da citação abre o mesmo menu do resto do balão. */
  onLongPress?: () => void;
  /** Sem a margem de baixo (barra do campo de mensagem e menu). */
  flush?: boolean;
  /** Troca o texto lido pelo leitor de tela (a barra do campo diz "Respondendo a…"). */
  accessibilityLabel?: string;
}) {
  const { t } = useTranslation('inbox');
  const view = describeReplyPreview(reply, context, t as unknown as Translate);
  const icon = KIND_ICON[view.kind];
  const mutedLine = !view.hasText && (view.kind === 'deleted' || view.kind === 'unavailable');
  const accent = onDark ? 'rgba(255,255,255,0.85)' : view.authorTone === 'contact' ? colors.primary : colors.textMuted;
  const authorColor = onDark ? '#fff' : view.authorTone === 'contact' ? colors.primary : colors.textSoft;
  const lineColor = onDark ? 'rgba(255,255,255,0.88)' : colors.textMuted;

  const body = (
    <>
      <View style={[styles.accent, { backgroundColor: accent }]} />
      <View style={styles.texts}>
        <Text style={[styles.author, { color: authorColor }]} numberOfLines={1}>
          {view.author}
        </Text>
        <View style={styles.lineRow}>
          {icon ? <Ionicons name={icon} size={14} color={lineColor} style={styles.icon} /> : null}
          <Text style={[styles.line, { color: lineColor }, mutedLine && styles.muted]} numberOfLines={2}>
            {view.line}
          </Text>
        </View>
      </View>
      {/* A `key` zera o "falhou" quando o mesmo desenho passa a mostrar outra mensagem (barra do campo). */}
      {view.thumbnailMediaId ? <QuoteThumb key={view.thumbnailMediaId} mediaId={view.thumbnailMediaId} /> : null}
    </>
  );

  const shape = [styles.shape, onDark ? styles.shapeOnDark : styles.shapeOnLight, !flush && styles.gap];
  const id = reply.id;
  const jump = onPress && id ? () => onPress(id) : undefined;
  if (!jump && !onLongPress) {
    return (
      <View style={shape} accessible accessibilityLabel={accessibilityLabel ?? t('reply.quotedA11y', { author: view.author, line: view.line })}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={jump}
      onLongPress={onLongPress}
      delayLongPress={380}
      accessibilityRole={jump ? 'button' : undefined}
      accessibilityLabel={jump ? t('reply.jumpA11y', { author: view.author, line: view.line }) : accessibilityLabel ?? t('reply.quotedA11y', { author: view.author, line: view.line })}
      style={({ pressed }) => [shape, pressed && jump && { opacity: 0.8 }]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shape: { minHeight: 44, flexDirection: 'row', alignItems: 'stretch', borderRadius: 8, overflow: 'hidden' },
  shapeOnLight: { backgroundColor: colors.pageBg },
  shapeOnDark: { backgroundColor: 'rgba(255,255,255,0.16)' },
  gap: { marginBottom: 6 },
  accent: { width: 3 },
  texts: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 1, paddingHorizontal: 8, paddingVertical: 5 },
  author: { ...text.label },
  lineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  icon: { marginTop: 2 },
  line: { ...text.caption, flexShrink: 1 },
  muted: { fontStyle: 'italic' },
  thumb: { width: THUMB, height: THUMB, alignSelf: 'center' },
});
