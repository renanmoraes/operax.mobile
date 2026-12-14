import { StyleSheet, View } from 'react-native';
import i18n from '@/src/i18n';
import { Button, Chip, Muted, T } from '@/src/design-system/ui';
import { colors } from '@/src/design-system/tokens';
import { timeAgo } from '@/src/shared/format';
import { ProviderMark } from './brands';
import { HEALTH_PLATFORM } from './health/healthStore';
import { useHealthState } from './health/useHealth';
import { phoneChannels, studentWatchStatus, useSaveStudentWatch, type StudentWatch, type WatchChannel } from './studentWatches';
import { ListRow, RowAction } from './watchParts';

const channelName = (id: WatchChannel) => (id === 'strava' ? 'Strava' : id === 'health_connect' ? 'Health Connect' : i18n.t('fitness:health.appName'));

/** Relógio que o aluno informa (BETTDOW): adicionar à direita; tocando, o modelo, por onde o treino chega e remover. */
export function StudentWatchRow({ watch, first }: { watch: StudentWatch; first: boolean }) {
  const { data: health } = useHealthState();
  const save = useSaveStudentWatch(watch.brand);
  const mine = watch.watch;
  const status = studentWatchStatus(watch, !!health?.connected);
  const channel = mine?.channel ? channelName(mine.channel) : '';
  const when = watch.last_activity ? timeAgo(watch.last_activity.started_at) : '';
  const set = (next: Partial<NonNullable<StudentWatch['watch']>>) => { if (!save.isPending) save.mutate({ model: mine?.model ?? null, channel: mine?.channel ?? null, ...next }); };
  const channels = phoneChannels(watch, HEALTH_PLATFORM);
  return (
    <>
      <ListRow
        first={first}
        mark={<ProviderMark id="bettdow" label={watch.label} size={40} />}
        title={[watch.label, mine?.model].filter(Boolean).join(' ')}
        subtitle={<Muted style={{ marginTop: 2 }}>{mine ? i18n.t(`fitness:informed.${status}`, { app: watch.app, channel, when }) : i18n.t('fitness:informed.subtitle', { app: watch.app })}</Muted>}
        right={mine ? undefined : <RowAction icon="add" label={i18n.t('fitness:informed.add', { name: watch.label })} busy={save.isPending} onPress={() => set({})} />}
        details={mine ? (
          <>
            <T role="captionStrong" tone="soft">{i18n.t('fitness:informed.model')}</T>
            <View style={styles.chips}>
              {[...watch.models, null].map((m) => <Chip key={m ?? 'other'} label={m ?? i18n.t('fitness:informed.other')} selected={mine.model === m} onPress={() => set({ model: m })} />)}
            </View>
            {channels.length ? (
              <>
                <T role="captionStrong" tone="soft">{i18n.t('fitness:informed.channel', { app: watch.app })}</T>
                <View style={styles.chips}>
                  {channels.map((c) => <Chip key={c} label={channelName(c)} selected={mine.channel === c} onPress={() => set({ channel: mine.channel === c ? null : c })} />)}
                </View>
              </>
            ) : null}
            <Muted>{i18n.t('fitness:informed.noSend')}</Muted>
            <Button label={i18n.t('fitness:informed.remove')} variant="ghost" compact onPress={() => save.mutate(null)} style={{ alignSelf: 'flex-start' }} />
          </>
        ) : undefined}
        toggleLabel={i18n.t('fitness:watch.options', { name: watch.label })}
      />
      {save.isError ? <T role="caption" style={styles.failed}>{i18n.t('fitness:informed.failed')}</T> : null}
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  failed: { color: colors.dangerText, marginLeft: 66, marginRight: 14, marginBottom: 12 },
});
