import { useState } from 'react';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Muted } from '@/src/design-system/ui';
import { appleWatchReady, appleWorkouts, sendToAppleWatch } from './appleWatch';
import { useProviders } from './connections';
import { pushTargets, sendError, useSendToWatch, watchDate } from './sendToWatch';
import type { FitnessWorkoutView, ProviderView } from './types';

/** Uma ação na ficha; quando há mais de um destino, a pessoa escolhe na folha. */
export function SendToWatch({ workout }: { workout: FitnessWorkoutView }) {
  const { data } = useProviders();
  const { t } = useTranslation('fitness');
  const [choosing, setChoosing] = useState(false);
  const providers = pushTargets(data, workout.parts);
  const apple = appleWatchReady() && appleWorkouts(workout).length > 0;
  if (!providers.length && !apple) return null;
  const multiple = providers.length + Number(apple) > 1;
  const choices = <>
      {apple ? <AppleButton workout={workout} /> : null}
      {providers.map((p) => <ProviderButton key={p.id} workout={workout} provider={p} only={!apple && providers.length === 1} />)}
    </>;
  return <View style={{ marginTop: 12, gap: 8 }}>
    {multiple ? <>
      <Button label={t('send.send')} icon="watch-outline" variant="soft" onPress={() => setChoosing(true)} />
      <BottomSheet visible={choosing} onClose={() => setChoosing(false)} title={t('send.choose')}>{choices}</BottomSheet>
    </> : choices}
  </View>;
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

/** Relógio com conta. Quem ainda não conectou conecta no mesmo toque e o treino segue. */
function ProviderButton({ workout, provider, only }: { workout: FitnessWorkoutView; provider: ProviderView; only: boolean }) {
  const { t } = useTranslation(['fitness']);
  const send = useSendToWatch(workout);
  const name = provider.id === 'zepp' ? 'Zepp' : provider.label;
  const note = send.isError
    ? sendError(send.error) ?? t('send.fail')
    : send.data === 'sent'
      ? t('send.sent', { name })
      : send.data === 'not_connected'
        ? t('send.notConnected', { name })
        : send.data
          ? t('send.later', { name, date: send.data.from.split('-').reverse().slice(0, 2).join('/') })
          : null;
  const label = !provider.connected ? t('send.connectAndSend', { name }) : only ? t('send.send') : t('send.sendTo', { name });
  return (
    <>
      <Button label={label} icon="watch-outline" variant="soft" loading={send.isPending} onPress={() => send.mutate(provider)} />
      <Note text={note} />
    </>
  );
}
