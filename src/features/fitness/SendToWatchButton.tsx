import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Muted } from '@/src/design-system/ui';
import { appleWatchReady, appleWorkouts, sendToAppleWatch } from './appleWatch';
import { useProviders } from './connections';
import { pushTarget, sendError, useSendToWatch, watchDate } from './sendToWatch';
import type { FitnessWorkoutView, ProviderView } from './types';

/** Enviar o treino para o relógio, de dentro da ficha: um botão por relógio que recebe treino neste aparelho. */
export function SendToWatch({ workout }: { workout: FitnessWorkoutView }) {
  const { data } = useProviders();
  const provider = pushTarget(data);
  const apple = appleWatchReady() && appleWorkouts(workout).length > 0;
  if (!provider && !apple) return null;
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      {apple ? <AppleButton workout={workout} /> : null}
      {provider ? <ProviderButton workout={workout} provider={provider} only={!apple} /> : null}
    </View>
  );
}

const Note = ({ text }: { text: string | null }) => (text ? <Muted style={{ textAlign: 'center', lineHeight: 19 }}>{text}</Muted> : null);

/** Apple Watch: sem conta para conectar, o iPhone pergunta uma vez se o Operax pode mandar treinos. */
function AppleButton({ workout }: { workout: FitnessWorkoutView }) {
  const { t } = useTranslation(['fitness']);
  const send = useMutation({ mutationFn: () => sendToAppleWatch(workout, watchDate(workout.schedule)), networkMode: 'always' });
  const outcome = send.isError ? 'failed' : send.data;
  return (
    <>
      <Button label={t('send.apple.send')} icon="watch-outline" variant="soft" loading={send.isPending} onPress={() => send.mutate()} />
      <Note text={outcome ? t(`send.apple.${outcome}`) : null} />
    </>
  );
}

/** Relógio com conta (Garmin). Quem ainda não conectou conecta no mesmo toque e o treino segue. */
function ProviderButton({ workout, provider, only }: { workout: FitnessWorkoutView; provider: ProviderView; only: boolean }) {
  const { t } = useTranslation(['fitness']);
  const send = useSendToWatch(workout);
  const note = send.isError
    ? sendError(send.error) ?? t('send.fail')
    : send.data === 'sent'
      ? t('send.sent', { name: provider.label })
      : send.data === 'not_connected'
        ? t('send.notConnected', { name: provider.label })
        : null;
  const label = !provider.connected ? t('send.connectAndSend', { name: provider.label }) : only ? t('send.send') : t('send.sendTo', { name: provider.label });
  return (
    <>
      <Button label={label} icon="watch-outline" variant="soft" loading={send.isPending} onPress={() => send.mutate(provider)} />
      <Note text={note} />
    </>
  );
}
