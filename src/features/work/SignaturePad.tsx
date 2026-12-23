import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import Svg, { Path } from 'react-native-svg';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { colors, radii, typography } from '@/src/design-system/tokens';
import { Button, Muted } from '@/src/design-system/ui';
import type { UploadFile } from '@/src/shared/api/upload';

/** Linha da assinatura em texto SVG a partir dos pontos tocados. */
export function strokePath(points: { x: number; y: number }[]): string {
  if (!points.length) return '';
  const [first, ...rest] = points;
  return `M${first.x.toFixed(1)},${first.y.toFixed(1)}${rest.map((p) => ` L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')}`;
}

/** Quadro para o cliente assinar com o dedo. Salva a imagem (PNG) e devolve como arquivo para subir na OS. */
export function SignatureSheet({ onClose, onSigned, saving }: { onClose: () => void; onSigned: (file: UploadFile) => void; saving?: boolean }) {
  const { t } = useTranslation('work');
  const box = useRef<ComponentRef<typeof View>>(null);
  const [strokes, setStrokes] = useState<string[]>([]);
  // Pontos do traço em andamento: objeto guardado no estado (não muda de identidade), lido só nos toques.
  const [buf] = useState(() => ({ points: [] as { x: number; y: number }[] }));
  const [live, setLive] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Dentro da folha que rola: o traço não pode virar rolagem no meio da assinatura.
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        buf.points = [{ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }];
        setLive(strokePath(buf.points));
      },
      onPanResponderMove: (e) => {
        buf.points.push({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY });
        setLive(strokePath(buf.points));
      },
      onPanResponderRelease: () => {
        const d = strokePath(buf.points);
        if (d) setStrokes((s) => [...s, d]);
        buf.points = [];
        setLive('');
      },
    }),
  );

  const save = async () => {
    if (!strokes.length) return setError(t('os.signEmpty'));
    setError(null);
    const uri = await captureRef(box, { format: 'png', quality: 1, result: 'tmpfile' });
    onSigned({ uri, name: `assinatura-${Date.now()}.png`, type: 'image/png' });
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('os.signTitle')}
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={t('os.signSave')} loading={saving} onPress={() => void save()} />
          <Button label={t('os.signClear')} variant="ghost" onPress={() => setStrokes([])} />
        </View>
      }
    >
      <Muted>{t('os.signHint')}</Muted>
      <View ref={box} collapsable={false} style={styles.box} {...pan.panHandlers} accessibilityLabel={t('os.signTitle')}>
        <Svg width="100%" height="100%">
          {strokes.map((d, i) => <Path key={i} d={d} stroke={colors.text} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
          {live ? <Path d={live} stroke={colors.text} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </Svg>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 12, height: 220, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, backgroundColor: '#ffffff', overflow: 'hidden' },
  error: { fontFamily: typography.fontFamily, fontSize: 13, color: colors.dangerText },
});
