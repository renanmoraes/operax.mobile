import { InBar } from '@/src/features/navigation/inBar';
import Stock from '@/app/trabalho/estoque';

/** Estoque como aba da barra de baixo: a mesma tela do Mais, sem voltar e com a barra embaixo. */
export default function StockTab() {
  return (
    <InBar>
      <Stock />
    </InBar>
  );
}
