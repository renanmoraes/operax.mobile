import { useQuery, useQueryClient } from '@tanstack/react-query';
import { showDialog } from '@/src/design-system/Dialog';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, EmptyState, IconButton, PressableScale, Screen, ScreenHeader, Segmented } from '@/src/design-system/ui';
import { colors, typography } from '@/src/design-system/tokens';
import { GLASS_TAB_BAR_SPACE } from '@/src/design-system/GlassTabBar';
import { ConversationCard } from '@/src/features/inbox/ConversationCard';
import { conversations as mockConversations, type Conversation } from '@/src/mocks/data';
import { useAuth } from '@/src/features/auth/AuthContext';
import { claimConversation, listConversations } from '@/src/shared/api/conversations.api';
import { mapApiConversation } from '@/src/features/inbox/mapConversation';
import { sortForHome } from '@/src/features/inbox/sortConversations';
import { useSocketEvents } from '@/src/shared/realtime/socket';
import { useQueueDrawer } from '@/src/features/queue/QueueDrawerContext';
import { QueueCard, QueueDrawer } from '@/src/features/queue/QueueDrawer';
import { InboxFilterSheet } from '@/src/features/inbox/InboxFilterSheet';
import { activeFilterCount, applyLocalFilter, EMPTY_FILTER, tabLabel, type InboxFilter, type InboxTab } from '@/src/features/inbox/filters';
import { useTeamConversations, useTeamCount } from '@/src/features/inbox/useTeamConversations';
import { SkeletonList } from '@/src/design-system/Skeleton';
import { RequirePermission, useCan } from '@/src/features/auth/useCan';
import { NumberFilter, useInboxConnections } from '@/src/features/attendance/channels';
import { PresenceButton } from '@/src/features/attendance/TeamPresence';
import { useThirdTab } from '@/src/features/navigation/useThirdTab';
import { useUnreadNotifications } from '@/src/features/notifications/useUnread';

export default function InboxScreenGuarded() {
  const { t } = useTranslation('inbox');
  return (
    <RequirePermission need="inbox" title={t('inbox.title')}>
      <InboxScreen />
    </RequirePermission>
  );
}

function InboxScreen() {
  const { t } = useTranslation('inbox');
  const insets = useSafeAreaInsets();
  const { mode, user } = useAuth();
  const { open, close, setQueueCount } = useQueueDrawer();
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const can = useCan();
  const thirdTab = useThirdTab();
  const unread = useUnreadNotifications();
  // Empresa com vários números: filtra as conversas de um número só (o servidor filtra; no demo, aqui).
  const [numberId, setNumberId] = useState<string | null>(null);
  const { idOf, multi } = useInboxConnections();
  const filterBy = multi ? numberId : null;
  const qc = useQueryClient();
  const live = mode === 'live';
  const seesTeam = can('inboxTeam');
  // Quem só acompanha (vê tudo e não assume) já abre na equipe: em Minhas não teria nada.
  const [picked, setTab] = useState<InboxTab>(() => (seesTeam && !can('claim') ? 'team' : 'mine'));
  const tab: InboxTab = picked === 'team' && !seesTeam ? 'mine' : picked;
  const [filter, setFilter] = useState<InboxFilter>(EMPTY_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const filters = activeFilterCount(filter, tab);
  const team = useTeamConversations(filter, filterBy, seesTeam && tab === 'team');
  const teamCount = useTeamCount(filterBy, seesTeam);

  const query = useQuery({
    queryKey: ['inbox', mode, user?.id, filterBy],
    enabled: mode === 'live',
    // Reserva se o tempo real cair (o normal é atualizar pelo socket, na hora).
    refetchInterval: 20_000,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const list = await listConversations({ limit: 100, sort_by: 'unread_first', ...(filterBy ? { connection_id: filterBy } : {}) });
      return (list.data ?? []).map((c) => mapApiConversation(c, user?.id));
    },
  });

  // Ao vivo: chegou mensagem, alguém assumiu/liberou/encerrou → a lista e os contadores mudam na hora.
  // A equipe relê no máximo a cada 2 s (os eventos de todos chegam em rajada) e o contador não relê por evento: ele
  // é pesado no servidor e já se atualiza a cada minuto.
  const teamTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (teamTimer.current) clearTimeout(teamTimer.current); }, []);
  const refresh = () => {
    void query.refetch();
    if (!seesTeam || teamTimer.current) return;
    teamTimer.current = setTimeout(() => {
      teamTimer.current = null;
      void qc.invalidateQueries({ queryKey: ['inbox-team'] }, { cancelRefetch: false });
    }, 2000);
  };
  useSocketEvents(
    {
      'conversation.new': refresh,
      'conversation.updated': refresh,
      'conversation.closed': refresh,
      'message.received': refresh,
      'message.sent': refresh,
      'assignment.claimed': refresh,
      'assignment.released': refresh,
    },
    mode === 'live',
  );

  const { active, queue, demoTeam } = useMemo(() => {
    const all = live ? query.data ?? [] : mockConversations.filter((c) => !filterBy || idOf(c) === filterBy);
    return {
      active: sortForHome(all.filter((c) => c.ownership === 'mine')),
      queue: all.filter((c) => c.ownership === 'queue'),
      demoTeam: live ? [] : all.filter((c) => c.ownership === 'mine' || c.ownership === 'other').map((c) => ({ ...c, queueId: c.queue })),
    };
  }, [live, query.data, filterBy, idOf]);

  const items =
    tab === 'team'
      ? live
        ? team.items
        : applyLocalFilter(demoTeam, filter).filter((c) => !filter.agent || c.assigneeId === filter.agent.id)
      : applyLocalFilter((tab === 'queue' ? queue : active).map((c) => (live ? c : { ...c, queueId: c.queue })), filter);
  const source = tab === 'team' ? team : query;
  const failed = live && source.isError && items.length === 0;

  const tabs = [
    { key: 'mine', label: tabLabel(t('tabs.mine'), live && !query.data ? null : active.length) },
    { key: 'queue', label: tabLabel(t('tabs.queue'), live && !query.data ? null : queue.length) },
    ...(seesTeam ? [{ key: 'team', label: tabLabel(t('tabs.team'), live ? teamCount : demoTeam.length) }] : []),
  ];
  const chips = [
    filter.agent && tab === 'team' ? { key: 'agent', label: filter.agent.name, off: { agent: null } } : null,
    filter.queue ? { key: 'queue', label: filter.queue.name, off: { queue: null } } : null,
    filter.unread ? { key: 'unread', label: t('filter.unread'), off: { unread: false } } : null,
  ].filter((c) => c !== null);

  useEffect(() => {
    setQueueCount(queue.length);
  }, [queue.length, setQueueCount]);

  const handleClaim = async (id: string) => {
    setClaimingId(id);
    try {
      if (mode === 'live') {
        await claimConversation(id);
        await query.refetch();
      }
      close();
      router.push(`/conversation/${id}`);
    } catch (e) {
      // A fila continua aberta; explica o motivo (outra pessoa assumiu, sem conexão…).
      const status = (e as { response?: { status?: number; data?: { message?: unknown } } })?.response;
      const msg = typeof status?.data?.message === 'string' && (status?.status ?? 500) < 500 ? status.data.message : t('inbox.claimFailed');
      void showDialog({ title: t('inbox.claimFailedTitle'), message: msg, tone: 'warn' });
      void query.refetch();
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        safe
        title={t('inbox.title')}
        onMenuPress={open}
        menuBadge={queue.length}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {thirdTab !== 'notifications' ? (
              <IconButton icon="notifications-outline" badge={unread > 0} accessibilityLabel={unread > 0 ? t('inbox.bellUnread', { count: unread }) : t('inbox.bell')} onPress={() => router.push('/(app)/notifications')} />
            ) : null}
            {can('teamPresence') ? <PresenceButton onPick={seesTeam ? (m) => { setFilter({ ...EMPTY_FILTER, agent: { id: m.id, name: m.name } }); setTab('team'); } : undefined} /> : <Badge label={mode === 'live' ? (query.isFetching ? t('inbox.updating') : t('inbox.online')) : t('inbox.demo')} tone={mode === 'live' ? 'success' : 'primary'} />}
          </View>
        }
      />
      <NumberFilter value={numberId} onChange={setNumberId} />
      <View style={styles.bar}>
        <Segmented value={tab} onChange={(k) => setTab(k as InboxTab)} options={tabs} style={{ flex: 1 }} />
        <IconButton
          icon="options-outline"
          tone={filters > 0 ? 'soft' : 'light'}
          size={50}
          badge={filters > 0}
          accessibilityLabel={filters > 0 ? t('filter.openActive', { count: filters }) : t('filter.open')}
          onPress={() => setFilterOpen(true)}
        />
      </View>
      {chips.length > 0 ? (
        <View style={styles.chips}>
          {chips.map((c) => (
            <PressableScale
              key={c.key}
              onPress={() => setFilter((f) => ({ ...f, ...c.off }))}
              accessibilityRole="button"
              accessibilityLabel={t('filter.remove', { name: c.label })}
              hitSlop={6}
              style={styles.chip}
            >
              <Text style={styles.chipText} numberOfLines={1}>{c.label}</Text>
              <Ionicons name="close" size={14} color={colors.primaryDeep} />
            </PressableScale>
          ))}
        </View>
      ) : null}

      {live && source.isLoading ? (
        <SkeletonList variant="conversation" count={4} style={{ paddingHorizontal: 20, paddingTop: 12 }} />
      ) : (
        <FlatList
          // Cada aba começa do topo.
          key={tab}
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: GLASS_TAB_BAR_SPACE + insets.bottom, gap: 10 }}
          refreshControl={
            live ? (
              <RefreshControl refreshing={source.isRefetching && !team.isFetchingNextPage} onRefresh={() => void source.refetch()} />
            ) : undefined
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (tab === 'team' && team.hasNextPage && !team.isFetching) void team.fetchNextPage();
          }}
          ListFooterComponent={tab === 'team' && team.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} /> : undefined}
          ListEmptyComponent={
            failed ? (
              <EmptyState icon="cloud-offline-outline" title={t('filter.loadFailed')} subtitle={t('filter.loadFailedSub')} actionLabel={t('filter.retry')} onAction={() => void source.refetch()} />
            ) : filters > 0 ? (
              <EmptyState icon="options-outline" title={t('filter.none')} actionLabel={t('filter.clear')} onAction={() => setFilter(EMPTY_FILTER)} />
            ) : tab === 'team' ? (
              <EmptyState icon="people-outline" title={t('filter.teamEmpty')} subtitle={t('filter.teamEmptySub')} />
            ) : tab === 'queue' ? (
              <EmptyState icon="checkmark-done-outline" title={t('queue.emptyTitle')} subtitle={t('queue.emptySub')} />
            ) : (
              <EmptyState title={t('inbox.emptyTitle')} subtitle={t('inbox.emptySub')} actionLabel={t('inbox.viewQueue')} onAction={() => setTab('queue')} />
            )
          }
          renderItem={({ item }) => {
            const openConversation = () => router.push(`/conversation/${item.id}`);
            return tab === 'queue' ? (
              <QueueCard item={item} claiming={claimingId === item.id} onClaim={can('claim') ? () => void handleClaim(item.id) : undefined} onOpen={openConversation} />
            ) : (
              <ConversationCard item={item} showAssignee={tab === 'team'} onPress={openConversation} />
            );
          }}
        />
      )}

      <InboxFilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)} tab={tab} value={filter} onChange={setFilter} />
      <QueueDrawer items={queue as Conversation[]} claimingId={claimingId} onClaim={handleClaim} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.primaryWash, maxWidth: 220 },
  chipText: { flexShrink: 1, fontFamily: typography.fontFamilySemiBold, fontSize: 13, color: colors.primaryDeep },
});
