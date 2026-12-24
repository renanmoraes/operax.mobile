import { requireOptionalNativeModule } from 'expo-modules-core';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Trava do app por digital ou rosto (Face ID, reconhecimento facial do Android), com a senha do aparelho
 * como alternativa. Na equipe a escolha é de cada pessoa (no tablet da recepção, quem desliga não desliga
 * para o colega) e começa ligada, porque atende, vende e vê dado de cliente. O aluno, paciente ou cliente
 * começa desligado e liga se quiser; a escolha vale para todas as empresas dele.
 */
export type LockRole = 'staff' | 'client';
export type LockMethod = 'face' | 'fingerprint' | 'biometric' | 'passcode';

/** Depois de quanto tempo fora do app ele pede de novo. */
export const LOCK_AFTER_MS = 2 * 60_000;

type LocalAuth = typeof import('expo-local-authentication');
let cached: LocalAuth | null | undefined;

/** O módulo só existe no app instalado a partir da versão que o trouxe; antes disso, a trava não aparece. */
function localAuth(): LocalAuth | null {
  if (cached !== undefined) return cached;
  if (Platform.OS === 'web' || !requireOptionalNativeModule('ExpoLocalAuthentication')) {
    cached = null;
    return cached;
  }
  // Carregado só aqui: no app antigo, sem o módulo nativo, importar no topo derrubaria o app.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  cached = require('expo-local-authentication') as LocalAuth;
  return cached;
}

/** O que o aparelho oferece. `null`: sem biometria nem senha de tela, não dá para travar. */
export async function lockMethod(): Promise<LockMethod | null> {
  const la = localAuth();
  if (!la) return null;
  try {
    const level = await la.getEnrolledLevelAsync();
    if (level === la.SecurityLevel.NONE) return null;
    if (level === la.SecurityLevel.SECRET) return 'passcode';
    const types = await la.supportedAuthenticationTypesAsync();
    const face = types.includes(la.AuthenticationType.FACIAL_RECOGNITION);
    // No Android o sistema escolhe na hora entre rosto e digital: com os dois, o botão não promete um deles.
    if (face && Platform.OS === 'android' && types.includes(la.AuthenticationType.FINGERPRINT)) return 'biometric';
    if (face) return 'face';
    if (types.includes(la.AuthenticationType.FINGERPRINT)) return 'fingerprint';
    return 'biometric';
  } catch {
    return null;
  }
}

/** Quem é a pessoa para a trava: o usuário na equipe; no cliente, o aparelho (o id muda a cada empresa). */
export function lockOwner(role: LockRole, userId: string | undefined): string {
  return role === 'staff' ? `staff_${(userId ?? '').replace(/[^A-Za-z0-9._-]/g, '')}` : 'client';
}

const key = (owner: string) => `operax_app_lock_${owner}`;

/** Ligada? Sem escolha gravada, vale o padrão do tipo de conta. */
export async function isLockOn(role: LockRole, owner: string): Promise<boolean> {
  if (!localAuth()) return false;
  const saved = await SecureStore.getItemAsync(key(owner)).catch(() => null);
  if (saved === 'on') return true;
  if (saved === 'off') return false;
  return role === 'staff';
}

export async function setLockOn(owner: string, on: boolean): Promise<void> {
  await SecureStore.setItemAsync(key(owner), on ? 'on' : 'off');
}

/** Pede a digital, o rosto ou a senha do aparelho. */
export async function unlock(prompt: string, cancelLabel: string): Promise<boolean> {
  const la = localAuth();
  if (!la) return true;
  try {
    const r = await la.authenticateAsync({ promptMessage: prompt, cancelLabel, disableDeviceFallback: false });
    return r.success;
  } catch {
    return false;
  }
}

/** Passou tempo suficiente fora do app para travar de novo? */
export function shouldRelock(leftAt: number | null, now: number): boolean {
  return leftAt !== null && now - leftAt >= LOCK_AFTER_MS;
}
