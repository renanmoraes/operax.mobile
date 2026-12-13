import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Muted } from '@/src/design-system/ui';
import { useProviders } from './connections';
import { pushTarget, sendError, useSendToWatch } from './sendToWatch';
import type { FitnessWorkoutView } from './types';

/** "Enviar para o relógio" dentro do treino. Quem ainda não conectou conecta no mesmo toque e o treino segue. */
export function SendToWatch({ workout }: { workout: FitnessWorkoutView }) {
  const { t } = useTranslation(['fitness']);
  const { data } = useProviders();
  const send = useSendToWatch(workout);
  const provider = pushTarget(data);
  if (!provider) return null;
  const note = send.isError
    ? sendError(send.error) ?? t('send.fail')
    : send.data === 'sent'
      ? t('send.sent', { name: provider.label })
      : send.data === 'not_connected'
        ? t('send.notConnected', { name: provider.label })
        : null;
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      <Button
        label={provider.connected ? t('send.send') : t('send.connectAndSend', { name: provider.label })}
        icon="watch-outline"
        variant="soft"
        loading={send.isPending}
        onPress={() => send.mutate(provider)}
      />
      {note ? <Muted style={{ textAlign: 'center', lineHeight: 19 }}>{note}</Muted> : null}
    </View>
  );
}
