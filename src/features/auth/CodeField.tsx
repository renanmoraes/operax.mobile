import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Body, Button, Field } from '@/src/design-system/ui';
import { colors } from '@/src/design-system/tokens';
import { codeFromText, waitForEmailCode } from './emailCode';

/**
 * Campo do código de 6 números: recebe o código do link do e-mail e tem "Colar código". O iPhone também sugere o código
 * acima do teclado (`one-time-code`).
 */
export function CodeField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const { t } = useTranslation('auth');
  const [missing, setMissing] = useState(false);
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  }, [onChange]);

  const fill = (code: string) => {
    setMissing(false);
    change.current(code);
  };

  useEffect(() => waitForEmailCode(fill), []);

  const paste = async () => {
    const code = codeFromText(await Clipboard.getStringAsync().catch(() => ''));
    if (code) fill(code);
    else setMissing(true);
  };

  return (
    <>
      <Field
        label={t('fields.code')}
        icon="keypad-outline"
        value={value}
        onChangeText={(v) => fill(v.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        placeholder="000000"
      />
      <Button label={t('code.paste')} icon="clipboard-outline" variant="ghost" compact onPress={() => void paste()} />
      {missing ? <Body style={{ color: colors.dangerText, fontSize: 13.5 }}>{t('code.nothingToPaste')}</Body> : null}
    </>
  );
}
