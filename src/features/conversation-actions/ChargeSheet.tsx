import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { colors, text } from '@/src/design-system/tokens';
import { Button, Chip, Field, Muted } from '@/src/design-system/ui';
import { maskDate } from '@/src/features/pos/signup';
import { createCharge, createPaymentLink, listCheckoutAccounts, listOpenTitles, sendChargeToWhatsapp, type PaymentCharge } from '@/src/shared/api/charges.api';
import { getContact } from '@/src/shared/api/contacts.api';
import { apiMessage } from '@/src/shared/api/pos.api';
import { decimalSepOf } from '@/src/shared/format/parseDecimal';
import { brl, cardMessage, centsFromInput, defaultDue, linkMessage, pixMessage } from './charge';

const MAX_TITLES = 24;
/** A cobrança existe; só a mensagem não saiu. */
class CreatedNotSent extends Error {}
const onlyDigits = (v: string) => v.replace(/\D/g, '');
const brDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/**
 * "Cobrar" da conversa. `link`: link de pagamento do Financeiro (conta de checkout da empresa). Quando o contato
 * já deve alguma coisa, o link cobra esses títulos, como no site; "Outro valor" cria uma cobrança avulsa.
 * `charge`: Pix ou cartão pelos Pagamentos da Operax, que pedem nome e CPF ou CNPJ de quem paga.
 *
 * Se a cobrança foi criada e só a mensagem falhou, a próxima tentativa reenvia a mensagem, sem criar outra.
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
  const { t, i18n } = useTranslation('inbox');
  const sep = decimalSepOf(i18n.language);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [method, setMethod] = useState<'pix' | 'card'>('pix');
  const [due, setDue] = useState(() => brDate(defaultDue()));
  const [accountId, setAccountId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [other, setOther] = useState(false);
  // Nulo enquanto a pessoa não mexe: vale o que está no cadastro do contato.
  const [payerNameTyped, setPayerName] = useState<string | null>(null);
  const [payerDocTyped, setPayerDoc] = useState<string | null>(null);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const accountsQ = useQuery({ queryKey: ['charge', 'accounts'], queryFn: listCheckoutAccounts, enabled: visible && mode === 'link', staleTime: 5 * 60_000 });
  const accounts = accountsQ.data ?? [];
  const account = accounts.find((a) => a.id === accountId) ?? accounts[0] ?? null;
  const titlesQ = useQuery({ queryKey: ['charge', 'open-titles', contactId], queryFn: () => listOpenTitles(contactId!), enabled: visible && mode === 'link' && !!contactId, staleTime: 0 });
  const titles = titlesQ.data ?? [];
  const byTitles = mode === 'link' && titles.length > 0 && !other;
  const contactQ = useQuery({ queryKey: ['contact', contactId, 'charge-payer'], queryFn: () => getContact(contactId!), enabled: visible && mode === 'charge' && !!contactId, staleTime: 60_000 });

  // Nome e documento vêm do cadastro do contato; a pessoa só confere.
  const contact = contactQ.data;
  const payerName = payerNameTyped ?? contact?.name ?? '';
  const payerDoc = payerDocTyped ?? contact?.document_number ?? '';

  const deliver = async (body: string) => {
    setPendingText(body);
    try {
      await sendText(body);
    } catch {
      throw new CreatedNotSent();
    }
    setPendingText(null);
  };

  const send = useMutation({
    mutationFn: async (cents: number | null) => {
      if (pendingText) return deliver(pendingText);
      if (mode === 'link') {
        if (byTitles) {
          const link = await createPaymentLink({ contact_id: contactId!, connection_id: account!.id, receivable_ids: picked });
          const total = link.amount_cents || titles.filter((x) => picked.includes(x.id)).reduce((s, x) => s + x.open_cents, 0);
          return deliver(linkMessage(contactName, link.description, total, link.url));
        }
        const [d, m, y] = due.split('/');
        const link = await createPaymentLink({ contact_id: contactId!, connection_id: account!.id, amount_cents: cents!, description: description.trim(), due_date: `${y}-${m}-${d}` });
        return deliver(linkMessage(contactName, link.description || description.trim(), link.amount_cents || cents!, link.url));
      }
      const charge: PaymentCharge = await createCharge({
        amountCents: cents!,
        method,
        conversationId,
        payerName: payerName.trim(),
        payerDocument: onlyDigits(payerDoc),
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(contactId ? { contactId } : {}),
      });
      if (method === 'pix') {
        // Igual ao site: primeiro o servidor manda o Pix; se não der, vai o código como texto.
        const queued = await sendChargeToWhatsapp(charge.id).then((r) => r.queued).catch(() => false);
        if (queued) return;
        return deliver(pixMessage(charge));
      }
      return deliver(cardMessage(charge));
    },
    onSuccess: () => {
      setAmount('');
      setDescription('');
      setPicked([]);
      setOther(false);
      setError(null);
      onSent();
    },
    onError: (e) => setError(e instanceof CreatedNotSent ? t('charge.createdNotSent') : apiMessage(e) ?? t('charge.failed')),
  });

  const submit = () => {
    if (pendingText) {
      setError(null);
      return send.mutate(null);
    }
    if (byTitles) {
      if (!picked.length) return setError(t('charge.pickTitle'));
      if (!contactId || !account) return setError(t('charge.failed'));
      setError(null);
      return send.mutate(null);
    }
    const cents = centsFromInput(amount, sep);
    if (!cents || cents < 100) return setError(t('charge.amountInvalid'));
    if (mode === 'link') {
      if (!description.trim()) return setError(t('charge.descriptionRequired'));
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(due)) return setError(t('charge.dueInvalid'));
      if (!contactId || !account) return setError(t('charge.failed'));
    } else {
      const doc = onlyDigits(payerDoc);
      if (!payerName.trim() || (doc.length !== 11 && doc.length !== 14)) return setError(t('charge.payerRequired'));
    }
    setError(null);
    send.mutate(cents);
  };

  const pickedCents = titles.filter((x) => picked.includes(x.id)).reduce((s, x) => s + x.open_cents, 0);
  const cents = byTitles ? pickedCents : centsFromInput(amount, sep);
  const label = pendingText ? t('charge.resendMessage') : cents ? t('charge.sendValue', { value: brl(cents) }) : t('charge.send');
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_TITLES ? p : [...p, id]));

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('charge.title')}
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label={label} loading={send.isPending} onPress={submit} />
        </View>
      }
    >
      <View style={{ gap: 14 }}>
        {mode === 'link' && titles.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={styles.label}>{t('charge.openTitles')}</Text>
            <View style={styles.wrap}>
              {titles.map((x) => (
                <Chip
                  key={x.id}
                  label={t('charge.titleLine', { description: x.description, due: brDate(x.due_date), value: brl(x.open_cents) })}
                  selected={!other && picked.includes(x.id)}
                  onPress={() => {
                    setOther(false);
                    toggle(x.id);
                  }}
                />
              ))}
              <Chip label={t('charge.otherValue')} selected={other} onPress={() => setOther((o) => !o)} />
            </View>
          </View>
        ) : null}
        {byTitles ? null : (
          <>
            <Field label={t('charge.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" />
            <Field label={mode === 'link' ? t('charge.description') : t('charge.descriptionOptional')} value={description} onChangeText={setDescription} maxLength={mode === 'link' ? 140 : 255} />
          </>
        )}
        {mode === 'charge' ? (
          <>
            <View style={styles.wrap}>
              <Chip label={t('charge.pix')} selected={method === 'pix'} onPress={() => setMethod('pix')} />
              <Chip label={t('charge.card')} selected={method === 'card'} onPress={() => setMethod('card')} />
            </View>
            <Field label={t('charge.payerName')} value={payerName} onChangeText={setPayerName} maxLength={190} />
            <Field label={t('charge.payerDocument')} value={payerDoc} onChangeText={setPayerDoc} keyboardType="number-pad" maxLength={18} />
          </>
        ) : (
          <>
            {byTitles ? null : <Field label={t('charge.due')} value={due} onChangeText={(v) => setDue(maskDate(v))} keyboardType="number-pad" placeholder="dd/mm/aaaa" maxLength={10} />}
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
  label: { ...text.callout, color: colors.textMuted },
  error: { ...text.callout, color: colors.dangerText },
});
