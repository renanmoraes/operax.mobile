import { Redirect, router, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/src/design-system/tokens';
import { GlassTabBar } from '@/src/design-system/GlassTabBar';
import { TAB_TRANSITION } from '@/src/design-system/tabTransition';
import { useAuth } from '@/src/features/auth/AuthContext';
import { hasPermission, PERMS, type PermissionNeed } from '@/src/features/auth/permissions';
import { useTeamChat } from '@/src/features/team-chat/TeamChatContext';
import { useQueryClient } from '@tanstack/react-query';
import { useSocketEvents } from '@/src/shared/realtime/socket';
import { useEffect, useState } from 'react';
import { hasSeenStaffOnboarding } from '@/src/features/permissions/permissions';
import { useStaffBar } from '@/src/features/navigation/useStaffBar';
import type { BarItem } from '@/src/features/navigation/tabBar';
import { useVocabularySync } from '@/src/features/vocabulary/useVocabularySync';

// Mesmas permissões do menu do Operax web: sem elas a aba nem aparece.
const TAB_PERMISSIONS: Record<string, PermissionNeed | undefined> = {
  'inbox/index': PERMS.inbox,
  agenda: PERMS.agenda,
  notifications: undefined,
  more: undefined,
};

const HIDDEN_ITEM = { display: 'none' } as const;

/** Rota de cada aba que pode entrar no meio da barra. */
const BAR_ROUTE: Record<BarItem, string> = {
  agenda: 'agenda',
  pdv: 'pdv-tab',
  people: 'people-tab',
  notifications: 'notifications',
  serviceOrders: 'os-tab',
  stock: 'stock-tab',
  classes: 'classes-tab',
  checkins: 'checkins-tab',
  summary: 'summary-tab',
  kanban: 'kanban',
};

export default function AppLayout() {
  const { isAuthenticated, user } = useAuth();
  const teamChat = useTeamChat();
  const qc = useQueryClient();
  // Aviso novo chega ao vivo na aba Avisos.
  const { t } = useTranslation('nav');
  // Meio da barra: até três abas pelos apps da empresa e pelo que a pessoa pode (ver tabBar.ts).
  const staffBar = useStaffBar();
  const barStyle = (item: BarItem) => (staffBar.bar.includes(item) ? undefined : HIDDEN_ITEM);
  const order = ['inbox/index', ...staffBar.bar.map((i) => BAR_ROUTE[i]), 'more'];
  const openOnPress = (href: Parameters<typeof router.push>[0]) => ({ tabPress: (e: { preventDefault: () => void }) => { e.preventDefault(); router.push(href); } });
  // Palavras da empresa (Pacientes, Clientes…): um app de terminologia instalado no Operax chega aqui.
  useVocabularySync();
  useSocketEvents({ 'notification.new': () => void qc.invalidateQueries({ queryKey: ['notifications'] }) }, user?.kind === 'staff');
  // Primeira entrada da equipe: pede as permissões do aparelho (depois ficam em Perfil).
  const [permsSeen, setPermsSeen] = useState<boolean | null>(null);
  useEffect(() => {
    void hasSeenStaffOnboarding().then(setPermsSeen);
  }, []);
  if (!isAuthenticated || user?.kind !== 'staff') return <Redirect href="/" />;
  if (permsSeen === null) return null;
  if (!permsSeen) return <Redirect href="/permissoes?inicio=1" />;

  const permissions = user?.kind === 'staff' ? user.permissions : undefined;
  const visible = (tab: keyof typeof TAB_PERMISSIONS) =>
    hasPermission(permissions, TAB_PERMISSIONS[tab]);

  return (
    <>
      <Tabs
        tabBar={(props) => <GlassTabBar {...props} order={order} />}
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: colors.pageBg },
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: 'Inter_700Bold', fontSize: 16 },
          sceneStyle: { backgroundColor: 'transparent' },
          ...TAB_TRANSITION,
        }}
      >
        <Tabs.Screen
          name="inbox/index"
          options={{
            title: t('staff.inbox'),
            headerShown: false,
            href: visible('inbox/index') ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="chatbubbles" size={size} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="agenda"
          options={{
            title: t('staff.agenda'),
            tabBarItemStyle: barStyle('agenda'),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="calendar" size={size} color={color as string} />
            ),
          }}
        />
        {/* Abas do meio: aparecem só as escolhidas para esta pessoa; as de tela de trabalho abrem a tela por cima. */}
        <Tabs.Screen
          name="pdv-tab"
          options={{
            title: t('staff.pos'),
            tabBarItemStyle: barStyle('pdv'),
            tabBarIcon: ({ color, size }) => <Ionicons name="storefront" size={size} color={color as string} />,
          }}
          listeners={openOnPress('/pdv')}
        />
        <Tabs.Screen
          name="people-tab"
          options={{
            title: t('staff.people'),
            tabBarItemStyle: barStyle('people'),
            tabBarIcon: ({ color, size }) => <Ionicons name="people" size={size} color={color as string} />,
          }}
          listeners={openOnPress('/pacientes')}
        />
        <Tabs.Screen
          name="notifications"
          options={{
            title: t('staff.notifications'),
            tabBarItemStyle: barStyle('notifications'),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="notifications" size={size} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="os-tab"
          options={{ title: t('staff.serviceOrders'), tabBarItemStyle: barStyle('serviceOrders'), tabBarIcon: ({ color, size }) => <Ionicons name="clipboard" size={size} color={color as string} /> }}
          listeners={openOnPress('/trabalho/os')}
        />
        <Tabs.Screen
          name="stock-tab"
          options={{ title: t('staff.stock'), tabBarItemStyle: barStyle('stock'), tabBarIcon: ({ color, size }) => <Ionicons name="cube" size={size} color={color as string} /> }}
          listeners={openOnPress('/trabalho/estoque')}
        />
        <Tabs.Screen
          name="classes-tab"
          options={{ title: t('staff.classes'), tabBarItemStyle: barStyle('classes'), tabBarIcon: ({ color, size }) => <Ionicons name="barbell" size={size} color={color as string} /> }}
          listeners={openOnPress('/trabalho/aulas')}
        />
        <Tabs.Screen
          name="checkins-tab"
          options={{ title: t('staff.checkins'), tabBarItemStyle: barStyle('checkins'), tabBarIcon: ({ color, size }) => <Ionicons name="enter" size={size} color={color as string} /> }}
          listeners={openOnPress('/trabalho/checkins')}
        />
        <Tabs.Screen
          name="summary-tab"
          options={{ title: t('staff.summary'), tabBarItemStyle: barStyle('summary'), tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart" size={size} color={color as string} /> }}
          listeners={openOnPress('/trabalho/resumo')}
        />
        <Tabs.Screen
          name="kanban"
          options={{ title: t('staff.kanban'), tabBarItemStyle: barStyle('kanban'), tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size} color={color as string} /> }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: t('staff.more'),
            headerShown: false,
            href: visible('more') ? undefined : null,
            // Mensagens novas do chat interno aparecem como contador na aba Mais.
            tabBarBadge: teamChat.unread > 0 ? teamChat.unread : undefined,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="ellipsis-horizontal-circle" size={size} color={color as string} />
            ),
          }}
        />
        {/* Telas abertas pelo Mais: ficam fora da barra, mas acessíveis. No expo-router 58
            `href: null` faz a rota redirecionar para a primeira aba, então só escondemos o item. */}
        <Tabs.Screen name="profile" options={{ title: t('staff.profile'), tabBarItemStyle: HIDDEN_ITEM }} />
        <Tabs.Screen name="history" options={{ title: t('staff.history'), tabBarItemStyle: HIDDEN_ITEM }} />
      </Tabs>
    </>
  );
}
