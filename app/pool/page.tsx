'use client';

import { CheckCircle2, ExternalLink, Landmark, Loader2, PiggyBank } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ConnectButton } from '@/ui/components/ConnectButton';
import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { Label } from '@/ui/components/ui/label';
import { ApiError, api } from '@/ui/lib/api';
import { contractUrl, shortAddr, shortHash } from '@/ui/lib/format';
import { signedFlow } from '@/ui/lib/onchain';
import type { PoolState } from '@/ui/types';
import { useWallet } from '@/ui/wallet/WalletProvider';

const AMOUNT_RE = /^\d+(\.\d{1,7})?$/;

export default function PoolPage() {
  const { publicKey, sign } = useWallet();
  const [pool, setPool] = useState<PoolState | null>(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ pool: PoolState }>('/api/pool');
      setPool(d.pool);
    } catch {
      setPool(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function fund() {
    if (!publicKey) return;
    if (!AMOUNT_RE.test(amount.trim()) || Number(amount) <= 0) {
      toast.error('Enter a positive amount (max 7 decimals).');
      return;
    }
    setBusy(true);
    try {
      const { txHash } = await signedFlow<{ txHash: string }>({
        url: '/api/pool',
        buildBody: { amount: amount.trim() },
        sign,
      });
      toast.success('Pool funded on-chain', { description: shortHash(txHash) });
      setAmount('');
      await load();
    } catch (err) {
      toast.error('Funding failed', {
        description: err instanceof ApiError ? err.message : 'Something went wrong.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-brand">
          <Landmark className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Grant pool</h1>
          <p className="text-muted-foreground">
            The on-chain XLM treasury every grant is disbursed from.
          </p>
        </div>
      </div>

      {/* Pool snapshot */}
      <div className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="grid gap-4 sm:grid-cols-3">
          <Metric label="Pool balance" value={pool ? `${pool.balance} XLM` : '—'} primary />
          <Metric label="Total disbursed" value={pool ? `${pool.totalDisbursed} XLM` : '—'} />
          <Metric label="Disbursements" value={pool ? String(pool.count) : '—'} />
        </div>

        {pool && (
          <div className="mt-6 grid gap-2 border-t border-border pt-5 text-sm sm:grid-cols-2">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Contract</div>
              <a
                href={contractUrl(pool.contractId)}
                target="_blank"
                rel="noreferrer"
                className="mono inline-flex items-center gap-1 font-medium text-brand hover:underline"
              >
                {shortAddr(pool.contractId, 6, 6)} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Pool admin
              </div>
              <span className="mono font-medium">{shortAddr(pool.admin, 6, 6)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Fund the pool */}
      <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2">
          <PiggyBank className="h-5 w-5 text-brand" />
          <h2 className="font-display text-xl font-semibold">Top up the pool</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Deposit native XLM into the contract&apos;s custody. You sign one transaction; the funds
          move into the on-chain pool and become available to disburse.
        </p>

        {!publicKey ? (
          <div className="mt-5 flex flex-col items-start gap-3 rounded-xl border border-border bg-secondary/40 p-5">
            <p className="text-sm text-muted-foreground">Connect a wallet to fund the pool.</p>
            <ConnectButton />
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label htmlFor="amount" className="mb-2 block">
                Amount (XLM)
              </Label>
              <Input
                id="amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="50"
              />
            </div>
            <Button size="lg" onClick={fund} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              Fund pool
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value, primary }: { label: string; value: string; primary?: boolean }) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/60 p-4">
      <div
        className={`font-display font-semibold tracking-tight ${primary ? 'text-3xl text-brand' : 'text-2xl text-foreground'}`}
      >
        {value}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
