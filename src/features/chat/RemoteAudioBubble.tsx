import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { getSignedMediaUrl } from '@/src/shared/api/media.api';
import { AudioBubble } from './AudioBubble';
import type { BubbleA11y, MessageStatus } from './MessageParts';

/**
 * Áudio que pode vir do servidor só com o id da mídia: busca o link assinado (e guarda por
 * alguns minutos) antes de entregar ao reprodutor. Áudio recém-gravado usa o arquivo local.
 */
export function RemoteAudioBubble({
  id,
  localUri,
  mediaId,
  durationS,
  at,
  mine,
  status,
  quote,
  onLongPress,
  a11y,
}: {
  id: string;
  localUri?: string;
  mediaId?: string;
  durationS?: number;
  at: string;
  mine: boolean;
  status?: MessageStatus;
  quote?: ReactNode;
  onLongPress?: () => void;
  a11y?: BubbleA11y;
}) {
  const signed = useQuery({
    queryKey: ['media-url', mediaId],
    enabled: !localUri && !!mediaId,
    queryFn: () => getSignedMediaUrl(mediaId!),
    // O link assinado vence em 5 minutos: guardado por mais tempo, a foto ou o áudio voltaria quebrado.
    staleTime: 4 * 60_000,
  });
  const source = localUri ?? signed.data ?? null;
  return <AudioBubble id={id} source={source} durationS={durationS} at={at} mine={mine} status={status} quote={quote} onLongPress={onLongPress} a11y={a11y} />;
}
