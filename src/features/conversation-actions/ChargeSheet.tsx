import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { colors, text } from '@/src/design-system/tokens';
import { Button, Chip, Field, Muted } from '@/src/design-system/ui';
import { maskDate } from '@/src/features/pos/signup';
import { createCharge, createPaymentLink, listCheckoutAccounts, sendChargeToWhatsapp, type PaymentCharge } from '@/src/shared/api/charges.api';
import { apiMessage } from '@/src/shared/api/pos.api';
import { brl, cardMessage, centsFromInput, defaultDue, linkMessage, pixMessage } from './charge';

/**
 * "Cobrar" da conversa. `link`: link de pagamento do Financeiro (conta de checkout da empresa, com vencimento).
 * `charge`: Pix ou cartão pelos Pagamentos da Operax. O texto vai para a conversa por `sendText`.
 */
export function ChargeSheet({ visible, mode, conversationId, contactId, contactName, onClose, sendText, onSent }: {
  visible: boolean;
  mode: 'link' | 'charge';
  conversationId: string;
  contactId: string | null;
  contactName: string;
  onClose: () => void;
  sendText: (body: string) => Promise<void>;
  onSent: () => void;
}) {
  const { t } = useTranslation('inbox');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [method, setMethod] = useState<'pix' | 'card'>('pix');
  const [due, setDue] = useState(() => defaultDue().split('-').reverse().join('/'));
  const [accountId, setAccountId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const accountsQ = useQuery({ queryKey: ['charge', 'accounts'], queryFn: listCheckoutAccounts, enabled: visible && mode === 'link', staleTime: 5 * 60_000 });
  const accounts = accountsQ.data ?? [];
  const account = accounts.find((a) => a.id === accountId) ?? accounts[0] ?? null;

  const send = useMutation({
    mutationFn: async (cents: number) => {
      if (mode === 'link') {
        const [d, m, y] = due.split('/');
        const link = await createPaymentLink({ contact_id: contactId!, connection_id: account!.id, amount_cents: cents, description: description.trim(), due_date: `${y}-${m}-${d}` });
        await sendText(linkMessage(contactName, link.description || description.trim(), link.amount_cents || cents, link.url));
        return;
      }
      const charge: PaymentCharge = await createCharge({ amountCents: cents, method, ...(description.trim() ? { description: description.trim() } : {}), ...(contactId ? { contactId } : {}), conversationId });
      if (method === 'pix') {
        // Igual ao site: primeiro o servidor manda o Pix; se não der, vai o código como texto.
        const queued = await sendChargeToWhatsapp(charge.id).then((r) => r.queued).catch(() => false);
        if (!queued) await sendText(pixMessage(charge));
        return;
      }
      await sendText(cardMessage(charge));
    },
    onSuccess: () => {
      setAmount('');
      setDescription('');
      onSent();
    },
    onError: (e) => setError(apiMessage(e) ?? t('charge.failed')),
  });

  const submit = () => {
    const cents = centsFromInput(amount);
    if (!cents || (mode === 'link' && cents < 100)) return setError(t('charge.amountInvalid'));
    if (mode === 'link') {
      if (!description.trim()) return setError(t('charge.descriptionRequired'));
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(due)) return setError(t('charge.dueInvalid'));
      if (!contactId || !account) return setError(t('charge.failed'));
    }
    setError(null);
    send.mutate(cents);
  };

  const cents = centsFromInput(amount);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('charge.title')}
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={cents ? t('charge.sendValue', { value: brl(cents) }) : t('charge.send')} loading={send.isPending} onPress={submit} />
        </View>
      }
    >
      <View style={{ gap: 14 }}>
        <Field label={t('charge.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" />
        <Field label={mode === 'link' ? t('charge.description') : t('charge.descriptionOptional')} value={description} onChangeText={setDescription} maxLength={mode === 'link' ? 140 : 255} />
        {mode === 'charge' ? (
          <View style={styles.wrap}>
            <Chip label={t('charge.pix')} selected={method === 'pix'} onPress={() => setMethod('pix')} />
            <Chip label={t('charge.card')} selected={method === 'card'} onPress={() => setMethod('card')} />
          </View>
        ) : (
          <>
            <Field label={t('charge.due')} value={due} onChangeText={(v) => setDue(maskDate(v))} keyboardType="number-pad" placeholder="dd/mm/aaaa" maxLength={10} />
            {accounts.length > 1 ? (
              <View style={styles.wrap}>
                {accounts.map((a) => <Chip key={a.id} label={`${a.bank} · ${a.label}`} selected={account?.id === a.id} onPress={() => setAccountId(a.id)} />)}
              </View>
            ) : account ? <Muted>{t('charge.account', { bank: account.bank, label: account.label })}</Muted> : null}
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { ...text.callout, color: colors.dangerText },
});
