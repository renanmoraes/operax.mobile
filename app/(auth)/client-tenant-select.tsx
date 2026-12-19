import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Toast, useToast } from '@/src/design-system/Toast';
import { Badge, Button, Card, HeroCard, IconTile, Muted } from '@/src/design-system/ui';
import { colors, text, typography } from '@/src/design-system/tokens';
import { useAuth } from '@/src/features/auth/AuthContext';
import { AuthShell } from '@/src/features/auth/AuthShell';
import { useCompanies } from '@/src/features/client/useClientData';
import { clientDataMode } from '@/src/features/client/dataMode';

function initialsOf(name: string) {
  return name
    .split(' ')
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

export default function ClientTenantSelectScreen() {
  const { t } = useTranslation('auth');
  const { user, switchTenant, refreshCompanies, logout } = useAuth();
  // Login real: ainda não há sessão de empresa aqui (me/companies daria 401); o nome e a marca vêm da lista do login.
  const { data: companies } = useCompanies({ enabled: clientDataMode() !== 'live' });
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const { toast, show } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Veio do Início para trocar de empresa: dá para voltar. Logo depois do login não há para onde voltar, então a saída é sair da conta.
  const canGoBack = user?.kind === 'client' && user.active_tenant_id != null;
  const memberships = user?.kind === 'client' ? user.memberships : [];
  const firstName = user?.kind === 'client' ? user.name?.split(' ')[0] : undefined;

  const pick = async (tenantId: string) => {
    setLoadingId(tenantId);
    try {
      await switchTenant(tenantId);
      router.replace('/(client)/inicio');
    } catch {
      /* mantém na tela; sem mensagem dedicada ainda nesta spec */
    } finally {
      setLoadingId(null);
    }
  };

  const leave = async () => {
    setLeaving(true);
    await logout().catch(() => undefined);
    router.replace('/');
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      if ((await refreshCompanies()) === 'entered') router.replace('/');
    } catch (e) {
      // Sessão vencida: só entrando de novo.
      if (isAxiosError(e) && e.response?.status === 401) return void leave();
      show(t('tenantSelect.refreshFailed'), 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const out = canGoBack ? null : <Button label={t('tenantSelect.logout')} variant="ghost" icon="log-out-outline" loading={leaving} onPress={() => void leave()} />;

  if (!memberships.length) {
    return (
      <>
      <AuthShell title={t('tenantSelect.emptyTitle')} subtitle={t('tenantSelect.emptyBody')} refreshing={refreshing} onRefresh={() => void refresh()} footer={out}>
        <Button label={t('tenantSelect.refresh')} icon="refresh" loading={refreshing} onPress={() => void refresh()} />
      </AuthShell>
      <Toast toast={toast} bottom={140} />
      </>
    );
  }

  return (
    <>
    <AuthShell
      onBack={canGoBack ? () => router.back() : undefined}
      refreshing={refreshing}
      onRefresh={() => void refresh()}
      title={firstName ? t('tenantSelect.titleNamed', { name: firstName }) : t('tenantSelect.title')}
      subtitle={t('tenantSelect.subtitle', { count: memberships.length })}
      footer={
        <>
          <Muted style={{ textAlign: 'center', lineHeight: 19 }}>{t('tenantSelect.notFound')}</Muted>
          {out}
        </>
      }
    >
      {memberships.map((m, i) => {
        const info = companies?.find((c) => c.name === m.tenant_name);
        const caps = info
          ? [info.capabilities.scheduling && t('tenantSelect.capSchedule'), info.capabilities.training && t('tenantSelect.capTraining'), info.capabilities.chat && t('tenantSelect.capChat')].filter(Boolean)
          : [];
        const busy = loadingId === m.tenant_id;
        const content = (
          <>
            <View style={styles.row}>
              <IconTile initials={info?.initials ?? initialsOf(m.tenant_name)} size={52} tone={i === 0 ? 'brand' : i === 1 ? 'soft' : 'neutral'} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{m.tenant_name}</Text>
                {info ? <Muted style={{ marginTop: 2 }}>{info.segment}</Muted> : null}
              </View>
              {busy ? <ActivityIndicator color={colors.primary} /> : i === 0 ? <Badge label={t('tenantSelect.lastAccess')} tone="primary" /> : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
            </View>
            {caps.length ? (
              <View style={styles.caps}>
                {caps.map((c) => (
                  <View key={String(c)} style={styles.cap}>
                    <Text style={styles.capText}>{c}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        );
        return i === 0 ? (
          <HeroCard key={m.tenant_id} onPress={() => pick(m.tenant_id)} accessibilityLabel={t('tenantSelect.enter', { name: m.tenant_name })} style={{ padding: 20 }}>
            {content}
          </HeroCard>
        ) : (
          <Card key={m.tenant_id} onPress={() => pick(m.tenant_id)} accessibilityLabel={t('tenantSelect.enter', { name: m.tenant_name })} style={{ padding: 20 }}>
            {content}
          </Card>
        );
      })}
    </AuthShell>
    <Toast toast={toast} bottom={140} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  name: { ...text.section, color: colors.text },
  caps: { flexDirection: 'row', gap: 6, marginTop: 16 },
  cap: { height: 30, paddingHorizontal: 11, borderRadius: 999, backgroundColor: 'rgba(240,242,245,0.9)', justifyContent: 'center' },
  capText: { fontFamily: typography.fontFamilyMedium, fontSize: 12, color: colors.textSoft },
});
