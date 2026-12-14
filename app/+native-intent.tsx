import { codeFromEmailLink, deliverEmailCode, isEmailCodeLink } from '@/src/features/auth/emailCode';

/**
 * Links que o celular entrega ao app. O botão "Copiar código" do e-mail de entrada preenche a tela que está pedindo o
 * código, sem trocar de tela (trocar perderia o desafio em andamento). Sem tela esperando, mostra o código para copiar.
 * O número nunca vai no endereço da tela, que entra no registro de erros.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!isEmailCodeLink(path)) return path;
  const code = codeFromEmailLink(path);
  if (!code) return initial ? '/' : null;
  return deliverEmailCode(code) ? null : '/codigo';
}
