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
