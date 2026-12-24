import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Keyboard, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, text } from '@/src/design-system/tokens';
import { Button } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { isLockOn, lockMethod, lockOwner, shouldRelock, unlock, type LockMethod } from './appLock';
import { lockEvents, setAppCovered } from './lockEvents';

/**
 * Cobre o app quando a trava está ligada: ao abrir e ao voltar depois de {@link LOCK_AFTER_MS} fora. Só some com a
 * digital, o rosto ou a senha do aparelho; "Sair da conta" fica como saída para quem não consegue desbloquear.
 * A cobertura é um Modal, para ficar por cima das folhas, diálogos e telas abertas como modal (e para o leitor de
 * tela não alcançar o que está atrás). No iPhone ela também cobre o app enquanto ele está no fundo, para a miniatura
 * da troca de apps não mostrar conversa nem venda; no Android isso exigiria bloquear o print da tela.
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
  const [checkedKey, setCheckedKey] = useState<string | null>(null);
  const leftAt = useRef<number | null>(null);
  const activeRef = useRef(false);
  const owner = role ? lockOwner(role, user?.id) : '';
  const sessionKey = owner;
  const active = isAuthenticated && mode === 'live' && !!role && enabled && !!method;
  const locked = active && unlockedKey !== sessionKey;
  const pending = isAuthenticated && mode === 'live' && !!role && checkedKey !== sessionKey && Platform.OS !== 'web';
  const shown = pending || (active && (locked || hidden));

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  // Lê a escolha da pessoa ao entrar, ao trocar de conta e quando ela muda no Perfil.
  useEffect(() => {
    let alive = true;
    const read = async () => {
      if (!isAuthenticated || !role) {
        if (alive) setEnabled(false);
        return;
      }
      const [m, on] = await Promise.all([lockMethod(), isLockOn(role, sessionKey)]);
      if (!alive) return;
      setMethod(m);
      setEnabled(on && !!m);
      setCheckedKey(sessionKey);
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

  // O tempo fora conta sempre, mesmo numa conta sem trava ou na tela de adicionar conta: quem troca de conta e
  // larga o celular não pode voltar à conta travada sem digital.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        setHidden(false);
        if (shouldRelock(leftAt.current, Date.now())) setUnlockedKey(null);
        leftAt.current = null;
        return;
      }
      // "inactive" no iPhone vem antes da foto da troca de apps: cobre já.
      if (activeRef.current) setHidden(true);
      if (s === 'background' && leftAt.current === null) leftAt.current = Date.now();
    });
    return () => sub.remove();
  }, []);

  // Coberto: o teclado fecha (senão esconde os botões e recebe o que for digitado) e ninguém marca leitura.
  useEffect(() => {
    setAppCovered(shown);
    if (shown) Keyboard.dismiss();
  }, [shown]);

  const tryUnlock = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await unlock(t('lock.prompt'), t('actions.cancel'));
    setBusy(false);
    if (ok) setUnlockedKey(sessionKey);
  };

  const signOut = async () => {
    await logout();
    // Fecha o que estiver aberto por cima (documento, folha): sem isso, sair revelaria a tela de trás.
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  // Pede sozinho quando trava com o app na frente.
  useEffect(() => {
    if (!locked || AppState.currentState !== 'active') return;
    const id = setTimeout(() => void tryUnlock(), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  if (!shown) return null;
  const how = method === 'face' ? t('lock.face') : method === 'fingerprint' ? t('lock.fingerprint') : method === 'passcode' ? t('lock.passcode') : t('lock.biometric');
  return (
    <Modal visible transparent={false} animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => undefined}>
      <View style={[styles.cover, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
        {pending ? null : (
          <>
            <View style={styles.center}>
              <View style={styles.badge}>
                <Ionicons name={method === 'face' ? 'scan-outline' : method === 'passcode' ? 'keypad-outline' : 'finger-print-outline'} size={36} color={colors.text} />
              </View>
              <Text style={styles.title}>{t('lock.title')}</Text>
            </View>
            {locked ? (
              <View style={styles.actions}>
                <Button label={t('lock.unlockWith', { how })} loading={busy} onPress={() => void tryUnlock()} />
                <Button label={t('lock.signOut')} variant="ghost" onPress={() => void signOut()} />
              </View>
            ) : null}
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cover: { flex: 1, backgroundColor: colors.pageBg, justifyContent: 'space-between', paddingHorizontal: 24 },
  center: { alignItems: 'center', gap: 16, marginTop: 80 },
  badge: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.cardBg, alignItems: 'center', justifyContent: 'center' },
  title: { ...text.title, color: colors.text, textAlign: 'center' },
  actions: { gap: 8, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
