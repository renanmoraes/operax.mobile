import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, text } from '@/src/design-system/tokens';
import { Button } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { isLockOn, lockMethod, shouldRelock, unlock, type LockMethod } from './appLock';
import { lockEvents } from './lockEvents';

/**
 * Cobre o app quando a trava está ligada: ao abrir, ao voltar depois de {@link LOCK_AFTER_MS} fora e, enquanto o app
 * está no fundo, para a miniatura da troca de apps não mostrar conversa nem venda. Só some com a digital, o rosto
 * ou a senha do aparelho; "Sair da conta" fica como saída para quem não consegue desbloquear.
 */
export function AppLockGate() {
  const { t } = useTranslation('common');
  const insets = useSafeAreaInsets();
  const { isAuthenticated, role, mode, logout, user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [method, setMethod] = useState<LockMethod | null>(null);
  // Sessão desbloqueada; ao abrir o app (ou entrar em outra conta) começa nula, então começa travado.
  const [unlockedKey, setUnlockedKey] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  // Conta cuja escolha já foi lida: até lá, a tela fica coberta para não mostrar nada antes de travar.
  const [checkedRole, setCheckedRole] = useState<string | null>(null);
  const leftAt = useRef<number | null>(null);
  const active = isAuthenticated && mode === 'live' && !!role && enabled && !!method;
  const sessionKey = `${role}:${user?.id ?? ''}`;
  const locked = active && unlockedKey !== sessionKey;

  // Lê a escolha da pessoa ao entrar, ao trocar de conta e quando ela muda no Perfil.
  useEffect(() => {
    let alive = true;
    const read = async () => {
      if (!isAuthenticated || !role) {
        if (alive) setEnabled(false);
        return;
      }
      const [m, on] = await Promise.all([lockMethod(), isLockOn(role)]);
      if (!alive) return;
      setMethod(m);
      setEnabled(on && !!m);
      setCheckedRole(role);
    };
    void read();
    // Quem acabou de ligar a trava no Perfil está com o app na mão: não trava na hora.
    const off = lockEvents.on(() => {
      setUnlockedKey(sessionKey);
      void read();
    });
    return () => {
      alive = false;
      off();
    };
  }, [isAuthenticated, role, sessionKey]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (!active) return;
      if (s === 'active') {
        setHidden(false);
        if (shouldRelock(leftAt.current, Date.now())) setUnlockedKey(null);
        leftAt.current = null;
        return;
      }
      // "inactive" no iPhone vem antes da foto da troca de apps: cobre já.
      setHidden(true);
      if (s === 'background' && leftAt.current === null) leftAt.current = Date.now();
    });
    return () => sub.remove();
  }, [active]);

  const tryUnlock = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await unlock(t('lock.prompt'), t('actions.cancel'));
    setBusy(false);
    if (ok) setUnlockedKey(sessionKey);
  };

  // Pede sozinho quando trava com o app na frente.
  useEffect(() => {
    if (!locked || AppState.currentState !== 'active') return;
    const id = setTimeout(() => void tryUnlock(), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  const pending = isAuthenticated && mode === 'live' && !!role && checkedRole !== role && Platform.OS !== 'web';
  if (pending) return <View style={[StyleSheet.absoluteFill, styles.cover]} />;
  if (!active || (!locked && !hidden)) return null;
  const how = method === 'face' ? t('lock.face') : method === 'fingerprint' ? t('lock.fingerprint') : method === 'passcode' ? t('lock.passcode') : t('lock.biometric');
  return (
    <View style={[StyleSheet.absoluteFill, styles.cover, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
      <View style={styles.center}>
        <View style={styles.badge}>
          <Ionicons name={method === 'face' ? 'scan-outline' : method === 'passcode' ? 'keypad-outline' : 'finger-print-outline'} size={36} color={colors.primary} />
        </View>
        <Text style={styles.title}>{t('lock.title')}</Text>
      </View>
      {locked ? (
        <View style={styles.actions}>
          <Button label={t('lock.unlockWith', { how })} loading={busy} onPress={() => void tryUnlock()} />
          <Button label={t('lock.signOut')} variant="ghost" onPress={() => void logout()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: colors.pageBg, justifyContent: 'space-between', paddingHorizontal: 24, zIndex: 1000, elevation: 1000 },
  center: { alignItems: 'center', gap: 16, marginTop: 80 },
  badge: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  title: { ...text.title, color: colors.text, textAlign: 'center' },
  actions: { gap: 8, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
