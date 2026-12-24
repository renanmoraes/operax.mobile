import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/src/features/auth/AuthContext';
import { colors } from '@/src/design-system/tokens';

/** Telas de trabalho da equipe abertas pelo Mais (sem barra inferior, cada uma com o próprio topo). */
export default function WorkStackLayout() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || user?.kind !== 'staff') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.pageBg } }} />;
}
