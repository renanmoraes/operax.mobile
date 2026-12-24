import { InBar } from '@/src/features/navigation/inBar';
import Pos from '@/app/pdv/index';

/** PDV como aba da barra de baixo: a mesma tela do Mais, sem voltar e com a barra embaixo. */
export default function PdvTab() {
  return (
    <InBar>
      <Pos />
    </InBar>
  );
}
