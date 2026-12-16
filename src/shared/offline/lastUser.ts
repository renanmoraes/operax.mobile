import { kvDeletePrefix, kvGet, kvSet } from '@/src/shared/db/localDb';
import type { AuthUser } from '@/src/shared/api/auth.api';

/**
 * Último perfil que o servidor confirmou, por lado (equipe e cliente). Abrir o app usa este perfil na hora, sem esperar
 * a internet: o servidor confere a sessão logo depois, e só uma recusa dele (401/403) tira a pessoa da conta.
 * Fica no banco local (e não no armazenamento seguro) porque não é segredo e pode passar do tamanho que ele aceita.
 */
const key = (role: 'staff' | 'client') => `operax_last_user.${role}`;

export async function saveLastUser(role: 'staff' | 'client', user: AuthUser): Promise<void> {
  if (user.kind !== role) return;
  await kvSet(key(role), user);
}

export async function loadLastUser(role: 'staff' | 'client'): Promise<AuthUser | null> {
  const u = await kvGet<AuthUser>(key(role));
  return u && u.kind === role && typeof u.id === 'string' ? u : null;
}

export function forgetLastUser(role: 'staff' | 'client'): Promise<void> {
  return kvDeletePrefix(key(role));
}
