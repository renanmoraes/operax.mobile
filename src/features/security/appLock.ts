import { requireOptionalNativeModule } from 'expo-modules-core';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Trava do app por digital ou rosto (Face ID, reconhecimento facial do Android), com a senha do aparelho
 * como alternativa. A escolha é de cada pessoa, por tipo de conta: a equipe começa com a trava ligada
 * (atende, vende e vê dado de cliente); o aluno, paciente ou cliente começa desligado e liga se quiser.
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
    if (types.includes(la.AuthenticationType.FACIAL_RECOGNITION)) return 'face';
    if (types.includes(la.AuthenticationType.FINGERPRINT)) return 'fingerprint';
    return 'biometric';
  } catch {
    return null;
  }
}

const key = (role: LockRole) => `operax_app_lock_${role}`;

/** Ligada? Sem escolha gravada, vale o padrão do tipo de conta. */
export async function isLockOn(role: LockRole): Promise<boolean> {
  if (!localAuth()) return false;
  const saved = await SecureStore.getItemAsync(key(role)).catch(() => null);
  if (saved === 'on') return true;
  if (saved === 'off') return false;
  return role === 'staff';
}

export async function setLockOn(role: LockRole, on: boolean): Promise<void> {
  await SecureStore.setItemAsync(key(role), on ? 'on' : 'off');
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
