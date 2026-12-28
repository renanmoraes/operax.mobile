import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Badge, HeroCard, IconName, Muted, Rise, Screen, ScreenHeader, SettingsGroup, SettingsRow } from '@/src/design-system/ui';
import { GLASS_TAB_BAR_SPACE } from '@/src/design-system/GlassTabBar';
import { colors, text, typography } from '@/src/design-system/tokens';
import { useAuth } from '@/src/features/auth/AuthContext';
import { initialsOf } from '@/src/features/inbox/ConversationCard';
import { TeamChatCard } from '@/src/features/team-chat/TeamChatCard';
import { useCan } from '@/src/features/auth/useCan';
import type { PermKey } from '@/src/features/auth/permissions';
import { getActiveApps } from '@/src/shared/api/attendance.api';
import { useStaffBar } from '@/src/features/navigation/useStaffBar';
import type { BarItem } from '@/src/features/navigation/tabBar';
import { useUnreadNotifications } from '@/src/features/notifications/useUnread';

const WORK: { id: 'agenda' | 'summary' | 'serviceOrders' | 'aggregatorCheckins' | 'fitnessClasses' | 'stock' | 'notifications' | 'pos' | 'newProduct' | 'eventCheckin' | 'patients' | 'kanban' | 'history' | 'quickReplies' | 'templates'; href: string; icon: IconName; perm: PermKey | null; app?: string }[] = [
  { id: 'agenda', href: '/(app)/agenda', icon: 'calendar-outline', perm: 'agenda', app: 'agenda' },
  { id: 'summary', href: '/trabalho/resumo', icon: 'stats-chart-outline', perm: 'summary' },
  { id: 'notifications', href: '/notifications', icon: 'notifications-outline', perm: null },
  { id: 'pos', href: '/pdv', icon: 'storefront-outline', perm: 'posSell', app: 'pos' },
  { id: 'newProduct', href: '/produtos/novo', icon: 'cube-outline', perm: 'productsManage', app: 'inventory-catalog' },
  { id: 'eventCheckin', href: '/eventos/checkin', icon: 'qr-code-outline', perm: 'eventsCheckin', app: 'events' },
  { id: 'serviceOrders', href: '/trabalho/os', icon: 'clipboard-outline', perm: 'serviceOrders', app: 'service-orders' },
  { id: 'aggregatorCheckins', href: '/trabalho/checkins', icon: 'enter-outline', perm: 'checkinsScreen', app: 'fitness' },
  { id: 'fitnessClasses', href: '/trabalho/aulas', icon: 'barbell-outline', perm: 'fitnessClasses', app: 'fitness' },
  { id: 'stock', href: '/trabalho/estoque', icon: 'cube-outline', perm: 'stock', app: 'inventory-catalog' },
  { id: 'patients', href: '/pacientes', icon: 'people-outline', perm: 'contacts' },
  { id: 'kanban', href: '/kanban', icon: 'grid-outline', perm: 'kanban' },
  { id: 'history', href: '/history', icon: 'time-outline', perm: 'history' },
  { id: 'quickReplies', href: '/quick-replies', icon: 'flash-outline', perm: 'quickReplies' },
  { id: 'templates', href: '/templates', icon: 'document-text-outline', perm: 'templates' },
];

/** Item do Mais que também pode estar na barra de baixo. */
const BAR_OF: Partial<Record<(typeof WORK)[number]['id'], BarItem>> = {
  agenda: 'agenda',
  summary: 'summary',
  notifications: 'notifications',
  pos: 'pdv',
  serviceOrders: 'serviceOrders',
  aggregatorCheckins: 'checkins',
  fitnessClasses: 'classes',
  stock: 'stock',
  patients: 'people',
  kanban: 'kanban',
};

const ACCOUNT: { id: 'push' | 'profile'; href: string; icon: IconName }[] = [
  { id: 'push', href: '/notification-prefs', icon: 'notifications-outline' },
  { id: 'profile', href: '/profile', icon: 'person-outline' },
];

export default function MoreScreen() {
  const { t } = useTranslation('staff');
  const insets = useSafeAreaInsets();
  const { user, mode } = useAuth();
  const can = useCan();
  // Item de app (o PDV) só aparece com o app instalado na empresa; na demonstração aparece sempre.
  const apps = useQuery({ queryKey: ['active-apps'], enabled: mode === 'live', staleTime: 10 * 60_000, queryFn: getActiveApps });
  const { bar } = useStaffBar();
  const unread = useUnreadNotifications();
  // O que já está na barra de baixo não se repete aqui.
  // Quem só libera o Mural do box (sem ver os check-ins) entra por Check-ins para o botão, a não ser que já o tenha em Aulas.
  const boxPassOnly = !can('aggregatorCheckins') && can('boxPass');
  const allowed = (item: (typeof WORK)[number]) => (item.id === 'aggregatorCheckins' ? can('aggregatorCheckins') || (boxPassOnly && !can('fitnessClasses')) : !item.perm || can(item.perm));
  const work = WORK.filter((item) => allowed(item) && !bar.includes(BAR_OF[item.id] as BarItem) && (!item.app || mode !== 'live' || (apps.data ?? []).includes(item.app)));

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: GLASS_TAB_BAR_SPACE + insets.bottom }}>
        <ScreenHeader title={t('more.title')} />
        <View style={{ paddingHorizontal: 20 }}>
          <Rise>
            <HeroCard style={{ padding: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Avatar initials={initialsOf(user?.name || t('common.user'))} size={56} tone="brand" />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.name} numberOfLines={1}>{user?.name || t('common.user')}</Text>
                  <Muted numberOfLines={1} style={{ marginTop: 2 }}>{user?.email || '—'}</Muted>
                </View>
                <Badge label={mode === 'live' ? t('common.online') : t('common.demo')} tone={mode === 'live' ? 'success' : 'primary'} />
              </View>
            </HeroCard>
          </Rise>
          {can('teamChat') ? (
            <>
              <Muted style={styles.groupLabel}>{t('more.team')}</Muted>
              <Rise index={1}>
                <TeamChatCard onPress={() => router.push('/equipe')} />
              </Rise>
            </>
          ) : null}
          {work.length ? (
            <>
              <Muted style={styles.groupLabel}>{t('more.work')}</Muted>
              <Rise index={2}>
                <SettingsGroup>
                  {work.map((item, i) => (
                    <SettingsRow key={item.href} icon={item.icon} title={t(`more.items.${item.id}.title`)} subtitle={item.id === 'aggregatorCheckins' && boxPassOnly ? t('more.items.aggregatorCheckins.hintBoxPass') : t(`more.items.${item.id}.hint`)} right={item.id === 'notifications' && unread > 0 ? <Badge label={String(unread)} tone="warn" /> : undefined} onPress={() => router.push(item.href as never)} last={i === work.length - 1} />
                  ))}
                </SettingsGroup>
              </Rise>
            </>
          ) : null}
          <Muted style={styles.groupLabel}>{t('more.account')}</Muted>
          <Rise index={3}>
            <SettingsGroup>
              {ACCOUNT.map((item, i) => (
                <SettingsRow key={item.href} icon={item.icon} title={t(`more.items.${item.id}.title`)} subtitle={t(`more.items.${item.id}.hint`)} onPress={() => router.push(item.href as never)} last={i === ACCOUNT.length - 1} />
              ))}
            </SettingsGroup>
          </Rise>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { ...text.title, color: colors.text },
  groupLabel: { marginTop: 22, marginBottom: 10, fontFamily: typography.fontFamilySemiBold },
});
