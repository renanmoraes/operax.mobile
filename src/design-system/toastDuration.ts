type Tone = 'success' | 'error' | 'info';

/**
 * Quanto tempo o aviso fica na tela. `ms` é o mínimo, para frase curta ("Enviado"). Frase longa ganha tempo de
 * leitura (cerca de 60 ms por letra) e erro fica pelo menos 4 s, porque é o que a pessoa precisa ler para agir.
 * Teto de 8 s para não cobrir a tela.
 */
export function toastDuration(message: string, tone: Tone, ms: number): number {
  const reading = 1200 + message.length * 60;
  return Math.min(8000, Math.max(ms, tone === 'error' ? 4000 : 0, reading));
}
