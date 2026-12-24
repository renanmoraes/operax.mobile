import { InBar } from '@/src/features/navigation/inBar';
import Checkins from '@/app/trabalho/checkins';

/** Check-ins como aba da barra de baixo: a mesma tela do Mais, sem voltar e com a barra embaixo. */
export default function CheckinsTab() {
  return (
    <InBar>
      <Checkins />
    </InBar>
  );
}
