import { router } from 'expo-router';
import { createContext, useContext, type ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GLASS_TAB_BAR_SPACE } from '@/src/design-system/GlassTabBar';

/**
 * Telas que abrem tanto pelo Mais (por cima, com voltar) quanto como aba da barra de baixo. Dentro da barra não há
 * para onde voltar, e o fim da lista precisa passar da barra.
 */
const InBarContext = createContext(false);

export function InBar({ children }: { children: ReactNode }) {
  return <InBarContext.Provider value>{children}</InBarContext.Provider>;
}

export function useInBar(): boolean {
  return useContext(InBarContext);
}

/** Voltar do topo: some quando a tela é uma aba da barra. */
export function useBackAction(): (() => void) | undefined {
  return useInBar() ? undefined : () => router.back();
}

/** Espaço no fim da tela: o da barra quando é aba; senão a área segura mais `extra`. */
export function useBottomSpace(extra = 24): number {
  const inBar = useInBar();
  const insets = useSafeAreaInsets();
  return inBar ? GLASS_TAB_BAR_SPACE + insets.bottom : insets.bottom + extra;
}
