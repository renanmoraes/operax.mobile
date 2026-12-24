import { InBar } from '@/src/features/navigation/inBar';
import Classes from '@/app/trabalho/aulas';

/** Aulas como aba da barra de baixo: a mesma tela do Mais, sem voltar e com a barra embaixo. */
export default function ClassesTab() {
  return (
    <InBar>
      <Classes />
    </InBar>
  );
}
