import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '@/src/features/auth/AuthContext';
import { colors } from '@/src/design-system/tokens';
import { resolveAuthRoute } from '@/src/features/auth/resolveAuthRoute';

export default function Index() {
  const { ready, role, isAuthenticated, needsMfa, user } = useAuth();

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.chromeNavy,
        }}
      >
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  // Sem sessão, o app sempre abre na escolha "Sou aluno, paciente ou cliente / Minha empresa usa o Operax", mesmo com um papel lembrado.
  if (role == null || (!isAuthenticated && !needsMfa)) {
    return <Redirect href={resolveAuthRoute({ phase: 'role_unselected' })} />;
  }

  if (role === 'staff') {
    return (
      <Redirect
        href={resolveAuthRoute({ phase: 'staff', authenticated: isAuthenticated, needsMfa, permissions: user?.kind === 'staff' ? user.permissions : undefined })}
      />
    );
  }

  const activeTenantId = user?.kind === 'client' ? user.active_tenant_id : null;
  return (
    <Redirect
      href={resolveAuthRoute({ phase: 'client', authenticated: isAuthenticated, activeTenantId })}
    />
  );
}
