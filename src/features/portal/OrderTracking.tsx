import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Badge, Body, Button, Card, Muted, ProgressBar } from '@/src/design-system/ui';
import { colors } from '@/src/design-system/tokens';
import { showDialog } from '@/src/design-system/Dialog';
import { openViewer } from '@/src/features/media/viewer';
import { openRemoteFile } from './openRemote';
import { shortDate } from './format';
import { portalOrderEvidence, type OrderTracking as Tracking, type PortalOrder } from '@/src/shared/api/portal.api';

export const occurrenceCardStyle = (severity?: string | null) => severity ? {
  borderWidth: 1, borderColor: severity === 'critical' ? colors.danger : severity === 'warning' ? colors.warn : colors.primary,
  backgroundColor: severity === 'critical' ? colors.dangerSoft : severity === 'warning' ? colors.warnSoft : colors.primarySoft,
} : {};

export function OrderTracking({ order, checklist = [], occurrences = [], evidence = [] }: Partial<Tracking> & { order: PortalOrder }) {
  const { t } = useTranslation('portal');
  const [busy, setBusy] = useState<string | null>(null);
  const p = order.progress;
  const open = async (id: string, name: string, mime: string) => {
    setBusy(id);
    try {
      const result = await portalOrderEvidence(order.id, id);
      if (mime.startsWith('image/')) openViewer({ kind: 'image', uri: result.url, title: name });
      else await openRemoteFile(result.url, name);
    }
    catch { await showDialog({ title: t('common.loadFail'), tone: 'warn' }); }
    finally { setBusy(null); }
  };
  return <>
    <Card style={{ gap: 10 }}>
      <Body>{t('services.tracking.progress')}{p?.percent != null ? ` · ${p.percent}%` : ''}</Body>
      {p?.percent != null ? <ProgressBar progress={p.percent / 100} /> : <Muted>{t('services.tracking.noChecklist')}</Muted>}
      {p && p.total > p.skipped ? <Muted>{t('services.tracking.count', { done: p.completed, total: p.total - p.skipped })}</Muted> : null}
      {p?.skipped ? <Muted>{t('services.tracking.skipped', { count: p.skipped })}</Muted> : null}
      {checklist.map((item) => <View key={item.id} style={{ gap: 4 }}>
        <Body>{item.title}</Body>
        <Badge label={t(`services.tracking.${item.status === 'completed' ? 'completed' : item.status === 'skipped' ? 'skippedItem' : 'pending'}`)} tone={item.status === 'completed' ? 'success' : 'neutral'} />
      </View>)}
    </Card>
    <Card style={{ gap: 12 }}>
      <Body>{t('services.tracking.occurrences')}</Body>
      {!occurrences.length ? <Muted>{t('services.tracking.noOccurrences')}</Muted> : null}
      {occurrences.map((item) => <Card key={item.id} style={[{ gap: 8 }, occurrenceCardStyle(item.status === 'open' ? item.severity : null)]}>
        <Badge label={t(`services.tracking.${item.status === 'open' ? 'open' : 'resolved'}`)} tone={item.status !== 'open' ? 'success' : item.severity === 'critical' ? 'danger' : item.severity === 'warning' ? 'warn' : 'primary'} />
        <Body>{item.description}</Body><Muted>{shortDate(item.created_at)}</Muted>
      </Card>)}
    </Card>
    <Card style={{ gap: 10 }}>
      <Body>{t('services.tracking.evidence')}</Body>
      {!evidence.length ? <Muted>{t('services.tracking.noEvidence')}</Muted> : null}
      {evidence.map((item) => <Button key={item.id} label={item.file_name} icon="image-outline" variant="soft" loading={busy === item.id} disabled={busy !== null} onPress={() => void open(item.id, item.file_name, item.mime_type)} />)}
    </Card>
  </>;
}
