import { InBar } from '@/src/features/navigation/inBar';
import Summary from '@/app/trabalho/resumo';

/** Resumo do dia como aba da barra de baixo: a mesma tela do Mais, sem voltar e com a barra embaixo. */
export default function SummaryTab() {
  return (
    <InBar>
      <Summary />
    </InBar>
  );
}
