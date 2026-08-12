'use client';

import { ArrowLeft, Coins, Info, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConnectButton } from '@/ui/components/ConnectButton';
import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { Label } from '@/ui/components/ui/label';
import { Textarea } from '@/ui/components/ui/textarea';
import { ApiError, api } from '@/ui/lib/api';
import { cn } from '@/ui/lib/utils';
import type { Grant } from '@/ui/types';
import { useWallet } from '@/ui/wallet/WalletProvider';

const AMOUNT_RE = /^\d+(\.\d{1,7})?$/;

export default function NewGrantPage() {
  const router = useRouter();
  const { publicKey, ready } = useWallet();

  const [title, setTitle] = useState('');
  const [purpose, setPurpose] = useState('');
  const [asset, setAsset] = useState<'XLM' | 'USDC'>('XLM');
  const [amount, setAmount] = useState('');
  const [recipientLabel, setRecipientLabel] = useState('');
  const [recipient, setRecipient] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (title.trim().length < 3) e.title = 'Add a short title (at least 3 characters).';
    if (purpose.trim().length < 5) e.purpose = 'Describe what this grant funds.';
    if (!AMOUNT_RE.test(amount.trim()) || Number(amount) <= 0)
      e.amount = 'Enter a positive amount (max 7 decimals).';
    if (!/^G[A-Z2-7]{55}$/.test(recipient.trim()))
      e.recipient = 'Enter a valid Stellar address (starts with G, 56 chars).';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!publicKey) {
      toast.error('Connect a wallet to create a grant');
      return;
    }
    if (!validate()) return;
    setSubmitting(true);
    try {
      const { grant } = await api<{ grant: Grant }>('/api/grants', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          purpose: purpose.trim(),
          recipientLabel: recipientLabel.trim(),
          recipientPublicKey: recipient.trim(),
          asset,
          amount: amount.trim(),
        }),
      });
      toast.success('Grant committed', { description: 'Disburse it on-chain when ready.' });
      router.push(`/grants/${grant.id}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Could not create the grant.';
      toast.error('Create failed', { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link
        href="/grants"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to grants
      </Link>

      <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">Commit a grant</h1>
      <p className="mt-2 text-muted-foreground">
        Record the grant now; nothing moves on-chain until you sign the disbursement on the next
        screen.
      </p>

      {ready && !publicKey && (
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-border bg-secondary/40 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 text-brand" />
            <p className="text-sm text-secondary-foreground">
              Connect a wallet to commit a grant. Browsing stays open to everyone.
            </p>
          </div>
          <ConnectButton size="sm" />
        </div>
      )}

      <form onSubmit={submit} className="mt-8 space-y-6">
        <Field label="Grant title" error={errors.title} htmlFor="title">
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Clean-water filters, Barangay relief"
            maxLength={80}
          />
        </Field>

        <Field label="Purpose" error={errors.purpose} htmlFor="purpose">
          <Textarea
            id="purpose"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="What does this grant pay for, and who benefits?"
            rows={3}
            maxLength={280}
          />
        </Field>

        <div>
          <Label className="mb-2 block">Asset</Label>
          <div className="grid grid-cols-2 gap-3">
            <AssetOption
              active={asset === 'XLM'}
              onClick={() => setAsset('XLM')}
              code="XLM"
              note="Native · no trustline · works for any funded wallet"
            />
            <AssetOption
              active={asset === 'USDC'}
              onClick={() => setAsset('USDC')}
              code="USDC"
              note="Opt-in · enable the trustline before disbursing"
            />
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-[1fr_1.4fr]">
          <Field label={`Amount (${asset})`} error={errors.amount} htmlFor="amount">
            <Input
              id="amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="25"
            />
          </Field>
          <Field label="Recipient label (optional)" htmlFor="label">
            <Input
              id="label"
              value={recipientLabel}
              onChange={(e) => setRecipientLabel(e.target.value)}
              placeholder="e.g. Relief team lead"
              maxLength={60}
            />
          </Field>
        </div>

        <Field label="Recipient Stellar address" error={errors.recipient} htmlFor="recipient">
          <Input
            id="recipient"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="G…"
            className="mono"
          />
        </Field>

        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground">
          <Coins className="h-4 w-4 shrink-0 text-brand" />
          The recipient must be a funded testnet account. XLM payments need no trustline; USDC
          requires both sides to hold a USDC trustline.
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting || !publicKey}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          {publicKey ? 'Commit grant' : 'Connect wallet to continue'}
        </Button>
      </form>
    </div>
  );
}

function Field({
  label,
  error,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor} className="mb-2 block">
        {label}
      </Label>
      {children}
      {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
    </div>
  );
}

function AssetOption({
  active,
  onClick,
  code,
  note,
}: {
  active: boolean;
  onClick: () => void;
  code: string;
  note: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-xl border p-4 text-left transition',
        active
          ? 'border-brand bg-secondary/60 ring-1 ring-brand'
          : 'border-border bg-card hover:border-brand/40',
      )}
    >
      <div className="font-display text-lg font-semibold">{code}</div>
      <div className="mt-1 text-xs text-muted-foreground">{note}</div>
    </button>
  );
}
