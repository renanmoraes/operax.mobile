import { isLockOn, LOCK_AFTER_MS, lockMethod, lockOwner, setLockOn, shouldRelock, unlock } from '../appLock';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
}));
jest.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => ({}) }));
const mockAuth = { success: true };
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  getEnrolledLevelAsync: jest.fn(async () => 3),
  supportedAuthenticationTypesAsync: jest.fn(async () => [2]),
  authenticateAsync: jest.fn(async () => mockAuth),
}));


describe('trava do app', () => {
  beforeEach(() => mockStore.clear());
  it('equipe começa travando; cliente começa sem trava', async () => {
    expect(await isLockOn('staff', lockOwner('staff', 'u1'))).toBe(true);
    expect(await isLockOn('client', lockOwner('client', 'c1'))).toBe(false);
  });
  it('a escolha da pessoa vale por cima do padrão', async () => {
    await setLockOn(lockOwner('staff', 'u1'), false);
    await setLockOn(lockOwner('client', 'c1'), true);
    expect(await isLockOn('staff', lockOwner('staff', 'u1'))).toBe(false);
    expect(await isLockOn('client', lockOwner('client', 'c1'))).toBe(true);
  });
  it('na equipe, quem desliga não desliga para o colega do mesmo aparelho', async () => {
    await setLockOn(lockOwner('staff', 'u1'), false);
    expect(await isLockOn('staff', lockOwner('staff', 'u2'))).toBe(true);
  });
  it('no cliente, a escolha vale para todas as empresas', () => {
    expect(lockOwner('client', 'contato-a')).toBe(lockOwner('client', 'contato-b'));
  });
  it('rosto quando o aparelho tem', async () => {
    expect(await lockMethod()).toBe('face');
  });
  it('trava de novo só depois do tempo fora', () => {
    expect(shouldRelock(null, 10)).toBe(false);
    expect(shouldRelock(0, LOCK_AFTER_MS - 1)).toBe(false);
    expect(shouldRelock(0, LOCK_AFTER_MS)).toBe(true);
  });
  it('desbloqueia só com sucesso', async () => {
    expect(await unlock('x', 'y')).toBe(true);
    mockAuth.success = false;
    expect(await unlock('x', 'y')).toBe(false);
  });
});
