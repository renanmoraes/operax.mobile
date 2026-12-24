import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from 'react-native';
import { colors } from '@/src/design-system/tokens';
import { SettingsRow } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { isLockOn, lockMethod, lockOwner, setLockOn, unlock, type LockMethod, type LockRole } from './appLock';
import { lockEvents } from './lockEvents';

/** Linha do Perfil para ligar ou desligar a trava. Some no aparelho sem digital, rosto nem senha de tela. */
export function LockSettingRow({ role, last }: { role: LockRole; last?: boolean }) {
  const { t } = useTranslation('common');
  const { user } = useAuth();
  const owner = lockOwner(role, user?.id);
  const [method, setMethod] = useState<LockMethod | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    void Promise.all([lockMethod(), isLockOn(role, owner)]).then(([m, v]) => {
      if (!alive) return;
      setMethod(m);
      setOn(v && !!m);
    });
    return () => {
      alive = false;
    };
  }, [role, owner]);
  if (!method) return null;
  const how = method === 'face' ? t('lock.face') : method === 'fingerprint' ? t('lock.fingerprint') : method === 'passcode' ? t('lock.passcode') : t('lock.biometric');
  const change = async (next: boolean) => {
    // Desligar pede a confirmação de quem é o dono do aparelho; ligar não precisa.
    if (!next && !(await unlock(t('lock.prompt'), t('actions.cancel')))) return;
    await setLockOn(owner, next);
    setOn(next);
    lockEvents.emit();
  };
  return (
    <SettingsRow
      icon={method === 'face' ? 'scan-outline' : 'finger-print-outline'}
      title={t('lock.settingTitle')}
      subtitle={t('lock.settingSub', { how })}
      last={last}
      // A linha inteira alterna: com o leitor de tela, o interruptor dentro dela não é alcançável sozinho.
      onPress={() => void change(!on)}
      right={<Switch value={on} onValueChange={(v) => void change(v)} trackColor={{ true: colors.primary }} accessibilityLabel={t('lock.settingTitle')} />}
    />
  );
}
