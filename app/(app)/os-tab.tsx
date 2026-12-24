import { InBar } from '@/src/features/navigation/inBar';
import OsList from '@/app/trabalho/os/index';

/** Ordens de serviço como aba da barra de baixo: a mesma tela do Mais, sem voltar e com a barra embaixo. */
export default function OsTab() {
  return (
    <InBar>
      <OsList />
    </InBar>
  );
}
