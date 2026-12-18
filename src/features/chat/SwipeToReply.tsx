import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import { colors } from '@/src/design-system/tokens';
import { SWIPE_TRIGGER_PX, isHorizontalSwipe, isSwipeArmed, swipeOffset } from './swipeReply';

const ICON = 34;

/**
 * Arrastar a mensagem para o meio da tela para responder, como no WhatsApp: a do cliente (à esquerda) anda para a
 * direita, a da equipe (à direita) anda para a esquerda. Um ícone de resposta aparece por trás e muda de cor quando
 * o balão andou o bastante; soltar ali responde, soltar antes disso devolve o balão ao lugar. Gesto na vertical segue
 * rolando a conversa. Sem `enabled`, a mensagem fica como estava (não dá para responder a ela agora).
 */
export function SwipeToReply({
  children,
  direction,
  enabled,
  onReply,
  highlighted = false,
}: {
  children: ReactNode;
  /** `1` mensagem do cliente (anda para a direita); `-1` mensagem da equipe (anda para a esquerda). */
  direction: 1 | -1;
  enabled: boolean;
  onReply: () => void;
  /** Linha destacada por um instante, quando alguém toca numa citação que leva até ela. */
  highlighted?: boolean;
}) {
  const [x] = useState(() => new Animated.Value(0));
  const [armed, setArmed] = useState(false);
  const latest = useRef({ direction, enabled, onReply });
  useEffect(() => {
    latest.current = { direction, enabled, onReply };
  });

  const pan = useMemo(() => {
    // O gesto vive em um objeto só: este PanResponder é criado uma vez e não pode trocar no meio do arrasto.
    const gesture = { armed: false };
    const settle = () => {
      gesture.armed = false;
      setArmed(false);
      Animated.timing(x, { toValue: 0, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    };
    // `latest` só é lido nos eventos do toque (nunca ao desenhar); o aviso do lint é conservador para esse padrão.
    /* eslint-disable react-hooks/refs */
    return PanResponder.create({
      // Só assume o toque quando o movimento é claramente de lado e para o meio da tela: o resto é rolagem.
      onMoveShouldSetPanResponder: (_, g) => latest.current.enabled && isHorizontalSwipe(g.dx, g.dy) && g.dx * latest.current.direction > 0,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const off = swipeOffset(g.dx, latest.current.direction);
        x.setValue(off);
        const now = isSwipeArmed(off);
        if (now !== gesture.armed) {
          gesture.armed = now;
          setArmed(now);
        }
      },
      onPanResponderRelease: (_, g) => {
        const fire = isSwipeArmed(swipeOffset(g.dx, latest.current.direction));
        settle();
        if (fire) latest.current.onReply();
      },
      onPanResponderTerminate: settle,
    });
    /* eslint-enable react-hooks/refs */
  }, [x]);

  const near = direction === 1 ? [0, SWIPE_TRIGGER_PX] : [-SWIPE_TRIGGER_PX, 0];
  const fade = x.interpolate({ inputRange: near, outputRange: direction === 1 ? [0, 1] : [1, 0], extrapolate: 'clamp' });
  const grow = x.interpolate({ inputRange: near, outputRange: direction === 1 ? [0.5, 1] : [1, 0.5], extrapolate: 'clamp' });

  return (
    <View style={[styles.row, highlighted && styles.highlight]}>
      {enabled ? (
        <Animated.View
          pointerEvents="none"
          accessible={false}
          style={[styles.icon, direction === 1 ? styles.iconStart : styles.iconEnd, armed && styles.iconArmed, { opacity: fade, transform: [{ scale: grow }] }]}
        >
          <Ionicons name="arrow-undo" size={18} color={armed ? colors.primary : colors.textMuted} />
        </Animated.View>
      ) : null}
      <Animated.View style={{ transform: [{ translateX: x }] }} {...(enabled ? pan.panHandlers : {})}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Ocupa a linha inteira também dentro de um pai alinhado a um lado (mensagem de outro número): sem isso ela encolhe e
  // a largura máxima do balão passa a valer sobre a largura dele mesmo, espremendo o texto.
  row: { alignSelf: 'stretch', justifyContent: 'center', borderRadius: 12 },
  highlight: { backgroundColor: colors.primaryTint },
  icon: { position: 'absolute', top: '50%', marginTop: -ICON / 2, width: ICON, height: ICON, borderRadius: ICON / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.border },
  iconStart: { left: 6 },
  iconEnd: { right: 6 },
  iconArmed: { backgroundColor: colors.primarySoft },
});
