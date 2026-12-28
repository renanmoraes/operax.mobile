import * as ImagePicker from 'expo-image-picker';

/** O iPhone já entrega o vídeo em H.264 e 720p: sobe mais rápido e o servidor compacta menos. No Android não tem efeito. */
export const VIDEO_EXPORT = { videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720 };

const MB = 1024 * 1024;

/** Limite em MB do arquivo grande demais, ou null. Foto e vídeo têm folga porque o servidor compacta. */
export function tooBigMb(size: number | null | undefined, mime: string | null | undefined): number | null {
  const limit = mime?.startsWith('image/') ? 50 : mime?.startsWith('audio/') ? 16 : 100;
  return size && size > limit * MB ? limit : null;
}

/** O motivo que o servidor deu para recusar o anexo (vídeo longo, foto que não coube), ou null se a falha foi outra. */
export function mediaRefusal(error: unknown): string | null {
  const response = (error as { response?: { status?: number; data?: { message?: unknown } } } | null | undefined)?.response;
  const message = response?.data?.message;
  return response?.status === 400 && typeof message === 'string' && message.trim() ? message : null;
}
