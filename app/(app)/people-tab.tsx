import { InBar } from '@/src/features/navigation/inBar';
import People from '@/app/pacientes/index';

/** Contatos como aba da barra de baixo: a mesma tela do Mais, sem voltar e com a barra embaixo. */
export default function PeopleTab() {
  return (
    <InBar>
      <People />
    </InBar>
  );
}
