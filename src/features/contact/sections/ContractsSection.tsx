import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { BottomSheet } from '@/src/design-system/BottomSheet';
import { showDialog } from '@/src/design-system/Dialog';
import { Badge, Button, Muted } from '@/src/design-system/ui';
import { useCan } from '@/src/features/auth/useCan';
import { getContractResendChannels, listContactContracts, resendContract, type Contract } from '@/src/shared/api/contact-extras.api';
import { apiMessage } from '@/src/shared/api/pos.api';
import { dayLabel } from '../format';
import { QueryState, RowCard } from '../parts';

const STATUSES = ['draft', 'awaiting_issuer', 'sent', 'partially_signed', 'completed', 'canceled', 'expired'] as const;
const WAITING = new Set(['sent', 'partially_signed']);
const TONE: Record<string, 'success' | 'primary' | 'warn' | 'neutral'> = { completed: 'success', sent: 'primary', awaiting_issuer: 'warn', partially_signed: 'warn', expired: 'warn' };

export function ContractsSection({ contactId }: { contactId: string }) {
  const { t } = useTranslation('contactMore');
  const q = useQuery({ queryKey: ['contact', contactId, 'contracts'], queryFn: () => listContactContracts(contactId) });
  const can = useCan();
  const [resending, setResending] = useState<Contract | null>(null);
  const items = q.data ?? [];
  const term = (a: string | null, b: string | null) =>
    a && b ? t('contracts.between', { from: dayLabel(a), to: dayLabel(b) }) : a ? t('contracts.from', { from: dayLabel(a) }) : b ? t('contracts.until', { to: dayLabel(b) }) : t('contracts.noTerm');
  return (
    <QueryState loading={q.isLoading} error={q.isError} failure={q.error} empty={items.length === 0} emptyIcon="document-attach-outline" emptyTitle={t('contracts.empty')} onRetry={() => void q.refetch()}>
      <View style={{ gap: 10 }}>
        {items.map((c) => (
          <RowCard
            key={c.id}
            title={`${c.number} · ${c.title}`}
            lines={[term(c.effective_start, c.effective_end)]}
            right={<Badge label={(STATUSES as readonly string[]).includes(c.status) ? t(`contracts.status.${c.status as (typeof STATUSES)[number]}`) : c.status} tone={TONE[c.status] ?? 'neutral'} />}
            onPress={can('contracts:send') && WAITING.has(c.status) ? () => setResending(c) : undefined}
          />
        ))}
      </View>
      {resending ? <ResendSheet contract={resending} onClose={() => setResending(null)} /> : null}
    </QueryState>
  );
}

/** Contrato esperando assinatura: manda o link de novo por e-mail ou WhatsApp. */
function ResendSheet({ contract, onClose }: { contract: Contract; onClose: () => void }) {
  const { t } = useTranslation('contactMore');
  const channelsQ = useQuery({ queryKey: ['contract', contract.id, 'resend-channels'], queryFn: () => getContractResendChannels(contract.id) });
  const send = useMutation({
    mutationFn: (channel: 'email' | 'whatsapp') => resendContract(contract.id, channel),
    onSuccess: (people) => {
      const failed = people.filter((p) => p.status === 'failed');
      const sent = people.filter((p) => p.status !== 'failed').length;
      if (failed.length && !sent) {
        void showDialog({ title: t('contracts.resendFailed'), message: failed.map((p) => `${p.name}: ${p.error ?? '—'}`).join('\n'), tone: 'warn' });
        return;
      }
      onClose();
      if (failed.length) void showDialog({ title: t('contracts.resentPartly', { sent, failed: failed.length }), message: failed.map((p) => `${p.name}: ${p.error ?? '—'}`).join('\n'), tone: 'warn' });
      else void showDialog({ title: t('contracts.resent'), tone: 'success' });
    },
    onError: (e) => void showDialog({ title: apiMessage(e) ?? t('contracts.resendFailed'), tone: 'warn' }),
  });
  return (
    <BottomSheet visible onClose={onClose} title={t('contracts.resendTitle')}>
      <View style={{ gap: 10 }}>
        <Muted>{`${contract.number} · ${contract.title}`}</Muted>
        {channelsQ.data?.whatsapp_available ? <Button label={t('contracts.byWhatsapp')} loading={send.isPending && send.variables === 'whatsapp'} onPress={() => send.mutate('whatsapp')} /> : null}
        <Button label={t('contracts.byEmail')} variant={channelsQ.data?.whatsapp_available ? 'soft' : 'primary'} loading={send.isPending && send.variables === 'email'} onPress={() => send.mutate('email')} />
      </View>
    </BottomSheet>
  );
}
