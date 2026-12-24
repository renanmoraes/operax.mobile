import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { showDialog } from '@/src/design-system/Dialog';
import { colors, radii, text } from '@/src/design-system/tokens';
import { Badge, Button, Card, Chip, EmptyState, Field, Loading, Muted, PressableScale, Screen, TopBar } from '@/src/design-system/ui';
import { useAuth } from '@/src/features/auth/AuthContext';
import { RequirePermission, useCan } from '@/src/features/auth/useCan';
import { pickPhotos } from '@/src/features/catalog/photos';
import { demoServiceOrders } from '@/src/features/work/demo';
import { blockingItems, isEvidenceItem, nextStatuses } from '@/src/features/work/os';
import { SignatureSheet } from '@/src/features/work/SignaturePad';
import { apiMessage } from '@/src/shared/api/pos.api';
import {
  assignServiceOrder,
  attachmentUrl,
  getServiceOrder,
  OS_NEEDS_REASON,
  setChecklistItem,
  transitionServiceOrder,
  uploadServiceOrderAttachment,
  type OsAttachment,
  type OsChecklistItem,
  type OsDetail,
  type OsStatus,
} from '@/src/shared/api/service-orders.api';
import type { UploadFile } from '@/src/shared/api/upload';

type PhotoMoment = 'before' | 'during' | 'after';

export default function OsDetailGuarded() {
  const { t } = useTranslation('work');
  return (
    <RequirePermission need="service_orders:read" title={t('os.title')}>
      <OsDetailScreen />
    </RequirePermission>
  );
}

function OsDetailScreen() {
  const { t } = useTranslation('work');
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, mode } = useAuth();
  const live = mode === 'live';
  const can = useCan();
  const qc = useQueryClient();
  const me = user?.kind === 'staff' ? user.id : undefined;
  const key = ['work', 'os', 'one', mode, id];
  const q = useQuery({ queryKey: key, queryFn: async (): Promise<OsDetail> => (live ? getServiceOrder(id) : demoServiceOrders().find((o) => o.id === id) ?? demoServiceOrders()[0]) });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ['work', 'os'] });
  };
  const fail = (e: unknown, fallback = t('os.failed')) => void showDialog({ title: apiMessage(e) ?? fallback, tone: 'warn' });

  const [moving, setMoving] = useState<OsStatus | null>(null);
  const [signing, setSigning] = useState<OsChecklistItem | null>(null);
  const [moment, setMoment] = useState<PhotoMoment>('during');

  const take = useMutation({ mutationFn: () => (live && me ? assignServiceOrder(id, me) : Promise.resolve()), onSuccess: refresh, onError: (e) => fail(e) });
  const upload = useMutation({
    mutationFn: async ({ file, item }: { file: UploadFile; item?: OsChecklistItem }) => {
      if (!live) return;
      await uploadServiceOrderAttachment(id, file, item ? { type: 'checklist', checklistItemId: item.id } : { type: moment });
    },
    onSuccess: () => {
      setSigning(null);
      refresh();
    },
    onError: (e) => fail(e, t('os.uploadFailed')),
  });
  const toggleItem = useMutation({
    mutationFn: (item: OsChecklistItem) => (live ? setChecklistItem(id, item.id, item.status === 'completed' ? 'pending' : 'completed') : Promise.resolve()),
    onSuccess: refresh,
    onError: (e) => fail(e),
  });

  const addPhotos = async (camera: boolean, item?: OsChecklistItem) => {
    const r = await pickPhotos(camera, item ? 1 : 5);
    if (r.error === 'tooBig') void showDialog({ title: t('os.photoTooBig'), tone: 'warn' });
    for (const file of r.files) await upload.mutateAsync({ file, item }).catch(() => undefined);
  };

  if (q.isLoading) return <Screen><TopBar title={t('os.title')} onBack={() => router.back()} safe /><Loading /></Screen>;
  const o = q.data;
  if (!o) return <Screen><TopBar title={t('os.title')} onBack={() => router.back()} safe /><EmptyState icon="clipboard-outline" title={t('os.failed')} actionLabel={t('os.confirm')} onAction={() => void q.refetch()} /></Screen>;

  const next = nextStatuses(o.status, (p) => can(p));
  const canUpload = can('service_orders:attachments_upload');
  const canCheck = can('service_orders:checklist_complete');
  const photos = o.attachments.filter((a) => !a.checklist_item_id && (a.media?.mime_type ?? 'image/').startsWith('image/'));
  const mine = !!me && o.responsible?.id === me;

  return (
    <Screen>
      <TopBar title={o.display_code} onBack={() => router.back()} safe />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: insets.bottom + 24, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <Card style={{ padding: 16, gap: 8 }}>
          <View style={styles.badges}>
            <Badge label={t(`os.status.${o.status}`)} tone="primary" />
            {o.priority !== 'normal' ? <Badge label={t(`os.priority.${o.priority}`)} tone={o.priority === 'low' ? 'neutral' : 'warn'} /> : null}
            {o.type?.name ? <Badge label={o.type.name} tone="neutral" /> : null}
          </View>
          <Text style={styles.title}>{o.title}</Text>
          {o.contact?.name ? (
            <PressableScale onPress={o.contact.id ? () => router.push(`/contact/${o.contact!.id}`) : undefined} accessibilityRole="link" accessibilityLabel={o.contact.name}>
              <Text style={styles.link}>{o.contact.name}</Text>
            </PressableScale>
          ) : null}
          <Muted>{o.responsible?.name ? t('os.responsible', { name: o.responsible.name }) : t('os.noResponsible')}</Muted>
          {o.vehicle ? <Muted>{`${t('os.vehicle')}: ${[o.vehicle.plate, o.vehicle.brand, o.vehicle.model].filter(Boolean).join(' · ')}${o.mileage != null ? ` · ${o.mileage} km` : ''}`}</Muted> : null}
          {!mine && can('service_orders:assign') && me ? <Button label={t('os.takeIt')} variant="soft" compact loading={take.isPending} onPress={() => take.mutate()} /> : null}
        </Card>

        {next.length ? (
          <View style={{ gap: 8 }}>
            <Text style={styles.section}>{t('os.moveTo')}</Text>
            <View style={styles.wrap}>
              {next.map((s, i) => (
                <Button key={s} label={t(`os.status.${s}`)} compact variant={s === 'completed' ? 'primary' : s === 'cancelled' ? 'ghost' : 'soft'} onPress={() => setMoving(s)} />
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ gap: 6 }}>
          <Text style={styles.section}>{t('os.description')}</Text>
          <Text style={styles.body}>{o.description}</Text>
        </View>

        {o.checklist_items.length ? (
          <View style={{ gap: 8 }}>
            <Text style={styles.section}>{t('os.checklist')}</Text>
            {o.checklist_items.map((item) => (
              <ChecklistRow
                key={item.id}
                item={item}
                canCheck={canCheck}
                canUpload={canUpload}
                busy={toggleItem.isPending || upload.isPending}
                onToggle={() => toggleItem.mutate(item)}
                onPhoto={() => void addPhotos(true, item)}
                onSign={() => setSigning(item)}
              />
            ))}
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text style={styles.section}>{t('os.photos')}</Text>
          {photos.length ? (
            <View style={styles.wrap}>
              {photos.map((a) => <Thumb key={a.id} orderId={o.id} att={a} live={live} />)}
            </View>
          ) : <Muted>{t('os.noPhotos')}</Muted>}
          {canUpload ? (
            <>
              <View style={styles.wrap}>
                {(['before', 'during', 'after'] as const).map((m) => (
                  <Chip key={m} label={t(`os.photo${m[0].toUpperCase()}${m.slice(1)}` as 'os.photoBefore')} selected={moment === m} onPress={() => setMoment(m)} />
                ))}
              </View>
              <View style={styles.wrap}>
                <Button label={t('os.addPhoto')} icon="camera-outline" compact variant="soft" loading={upload.isPending} onPress={() => void addPhotos(true)} />
                <Button label={t('os.fromGallery')} icon="images-outline" compact variant="soft" onPress={() => void addPhotos(false)} />
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>

      {moving ? (
        <MoveSheet
          order={o}
          to={moving}
          live={live}
          onClose={() => setMoving(null)}
          onDone={() => {
            setMoving(null);
            refresh();
          }}
        />
      ) : null}
      {signing ? <SignatureSheet saving={upload.isPending} onClose={() => setSigning(null)} onSigned={(file) => upload.mutate({ file, item: signing })} /> : null}
    </Screen>
  );
}

function ChecklistRow({ item, canCheck, canUpload, busy, onToggle, onPhoto, onSign }: { item: OsChecklistItem; canCheck: boolean; canUpload: boolean; busy: boolean; onToggle: () => void; onPhoto: () => void; onSign: () => void }) {
  const { t } = useTranslation('work');
  const done = item.status === 'completed';
  const evidence = isEvidenceItem(item);
  return (
    <Card style={styles.item}>
      <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={done ? colors.success : colors.textMuted} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.body}>{item.title}</Text>
        {item.is_required ? <Muted>{t('os.required')}</Muted> : null}
      </View>
      {!done && evidence && canUpload ? (
        item.item_type === 'signature'
          ? <Button label={t('os.sign')} compact variant="soft" icon="create-outline" onPress={onSign} />
          : <Button label={t('os.addPhoto')} compact variant="soft" icon="camera-outline" disabled={busy} onPress={onPhoto} />
      ) : !evidence && canCheck ? (
        <Button label={done ? t('os.reopenItem') : t('os.markDone')} compact variant={done ? 'ghost' : 'soft'} disabled={busy} onPress={onToggle} />
      ) : null}
    </Card>
  );
}

function Thumb({ orderId, att, live }: { orderId: string; att: OsAttachment; live: boolean }) {
  const url = useQuery({ queryKey: ['work', 'os', 'att', att.id], queryFn: () => attachmentUrl(orderId, att.id), enabled: live, staleTime: 10 * 60_000 });
  return url.data ? <Image source={{ uri: url.data }} style={styles.thumb} contentFit="cover" accessibilityLabel={att.media?.file_name ?? ''} /> : <View style={styles.thumb} />;
}

function MoveSheet({ order, to, live, onClose, onDone }: { order: OsDetail; to: OsStatus; live: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation('work');
  const [reason, setReason] = useState('');
  const [summary, setSummary] = useState(order.execution_summary ?? '');
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [key] = useState(() => `mobile-${order.id}-${to}-${Date.now()}`);
  const finishing = to === 'completed';
  const needsReason = OS_NEEDS_REASON.includes(to);
  const blocking = blockingItems(order.checklist_items, to);
  const save = useMutation({
    mutationFn: () => (live ? transitionServiceOrder(order.id, to, { idempotency_key: key, ...(needsReason ? { reason: reason.trim() } : {}), ...(finishing ? { execution_summary: summary.trim(), notify_customer: notify } : {}) }) : Promise.resolve()),
    onSuccess: onDone,
    onError: (e) => setError(apiMessage(e) ?? t('os.failed')),
  });
  const submit = () => {
    if (needsReason && !reason.trim()) return setError(t('os.reasonRequired'));
    if (finishing && !summary.trim()) return setError(t('os.summaryRequired'));
    setError(null);
    save.mutate();
  };
  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={finishing ? t('os.finishTitle') : `${t('os.moveTo')} ${t(`os.status.${to}`)}`}
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={t('os.confirm')} loading={save.isPending} disabled={blocking.length > 0} onPress={submit} />
        </View>
      }
    >
      <View style={{ gap: 14 }}>
        {blocking.length ? <Text style={styles.error}>{t('os.blocking', { count: blocking.length })}</Text> : null}
        {needsReason ? <Field label={t('os.reasonTitle')} value={reason} onChangeText={setReason} multiline placeholder={t('os.reasonHint')} maxLength={4000} /> : null}
        {finishing ? (
          <>
            <Field label={t('os.summary')} value={summary} onChangeText={setSummary} multiline maxLength={20000} />
            <View style={styles.switchRow}>
              <Text style={[styles.body, { flex: 1 }]}>{t('os.notifyCustomer')}</Text>
              <Switch value={notify} onValueChange={setNotify} accessibilityLabel={t('os.notifyCustomer')} />
            </View>
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  title: { ...text.title, color: colors.text },
  link: { ...text.bodyStrong, color: colors.primary },
  section: { ...text.section, color: colors.text },
  body: { ...text.body, color: colors.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 96, height: 96, borderRadius: radii.sm, backgroundColor: colors.border },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  error: { ...text.callout, color: colors.dangerText },
});
