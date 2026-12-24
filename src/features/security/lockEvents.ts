/** Aviso de que a pessoa ligou ou desligou a trava no Perfil, para a cobertura reler a escolha. */
type Listener = () => void;
const listeners = new Set<Listener>();

export const lockEvents = {
  on(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  emit() {
    listeners.forEach((fn) => fn());
  },
};

let covered = false;

/** A trava está cobrindo o app? Quem marca mensagem como lida pergunta antes: coberto, ninguém viu. */
export function isAppCovered(): boolean {
  return covered;
}

export function setAppCovered(next: boolean): void {
  covered = next;
}
