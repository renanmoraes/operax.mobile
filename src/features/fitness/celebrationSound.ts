import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

/**
 * Sinos da comemoração de conquistas (`assets/audio/conquista-sinos.mp3`, som sintetizado para o app: um arpejo de
 * sinos que sobe e fica soando). Para trocar o som, basta substituir o arquivo.
 *
 * - Respeita o modo silencioso do aparelho (não toca com o iPhone no silencioso nem com o Android em silencioso/vibrar).
 * - Toca por cima da música de quem está treinando, sem pausar nem abaixar nada.
 * - Nunca derruba a tela: se o áudio falhar, a comemoração segue muda.
 */
const CHIME: number = require('@/assets/audio/conquista-sinos.mp3');

let current: { remove: () => void } | null = null;
/** Muda a cada tocar/parar: quem saiu da tela antes do áudio ficar pronto não ouve nada. */
let turn = 0;

export async function playAchievementChime(): Promise<void> {
  stopAchievementChime();
  const mine = turn;
  try {
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
    if (mine !== turn) return;
    const player = createAudioPlayer(CHIME);
    player.volume = 0.55;
    player.play();
    current = player;
    player.addListener('playbackStatusUpdate', (st) => {
      if (st.didJustFinish && current === player) stopAchievementChime();
    });
  } catch {
    // sem som
  }
}

/** Saiu da tela: solta o tocador (o som para). */
export function stopAchievementChime() {
  turn += 1;
  try {
    current?.remove();
  } catch {
    // já solto
  }
  current = null;
}
