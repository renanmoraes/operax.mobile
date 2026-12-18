import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import { getSignedMediaUrl } from '@/src/shared/api/media.api';
import { openDocument, openViewer } from '@/src/features/media/viewer';
import { MediaBubble, type BubbleA11y, type ChatMediaData, type MessageStatus } from './MessageParts';

/**
 * Foto, vídeo ou documento do atendimento. A mensagem vem do servidor só com o id da mídia: busca o link assinado
 * (e guarda por 4 minutos, antes de o link vencer) para mostrar a foto e abrir ao tocar. Sem isso o balão ficava só com o desenho de foto.
 */
export function RemoteMediaBubble({
  kind,
  mediaId,
  fileName,
  caption,
  at,
  mine,
  status,
  quote,
  onLongPress,
  a11y,
}: {
  kind: 'image' | 'video' | 'document';
  mediaId?: string;
  fileName?: string;
  caption?: string;
  at: string;
  mine: boolean;
  status?: MessageStatus;
  quote?: ReactNode;
  onLongPress?: () => void;
  a11y?: BubbleA11y;
}) {
  const signed = useQuery({
    queryKey: ['media-url', mediaId],
    enabled: !!mediaId,
    queryFn: () => getSignedMediaUrl(mediaId!),
    // O link assinado vence em 5 minutos: guardado por mais tempo, a foto ou o áudio voltaria quebrado.
    staleTime: 4 * 60_000,
  });
  const uri = typeof signed.data === 'string' && signed.data ? signed.data : undefined;
  const media: ChatMediaData =
    kind === 'document' ? { kind: 'document', name: fileName ?? '', uri } : kind === 'image' ? { kind: 'image', uri } : { kind: 'video', uri };
  const onOpen = uri
    ? () => {
        if (kind === 'image') openViewer({ kind: 'image', uri, title: caption || undefined });
        else if (kind === 'document') void openDocument(uri, fileName || 'documento');
        else void Linking.openURL(uri);
      }
    : undefined;
  return <MediaBubble media={media} caption={caption} at={at} mine={mine} status={status} onOpen={onOpen} quote={quote} onLongPress={onLongPress} a11y={a11y} />;
}
