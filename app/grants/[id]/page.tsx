'use client';

import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  Loader2,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ConnectButton } from '@/ui/components/ConnectButton';
import { Badge } from '@/ui/components/ui/badge';
import { Button } from '@/ui/components/ui/button';
import { ApiError, api } from '@/ui/lib/api';
import { accountUrl, fmtAmount, shortAddr, shortHash, txUrl } from '@/ui/lib/format';
import { signedFlow } from '@/ui/lib/onchain';
import type { FunderSnapshot, Grant } from '@/ui/types';
import { useWallet } from '@/ui/wallet/WalletProvider';

export default function GrantDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { publicKey, sign } = useWallet();

  const [grant, setGrant] = useState<Grant | null>(null);
  const [funder, setFunder] = useState<FunderSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<null | 'disburse' | 'usdc'>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ grant: Grant; funder: FunderSnapshot }>(`/api/grants/${id}`);
      setGrant(d.grant);
      setFunder(d.funder);
    } catch {
      setGrant(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const POOL_ADMIN = process.env.NEXT_PUBLIC_GRANT_POOL_ADMIN ?? '';
  const isXlm = grant?.asset === 'XLM';
  // XLM grants are released from the shared on-chain pool by the pool admin.
  // USDC grants are a direct payment from the grant's own funder wallet.
  const canDisburse =
    !!grant && (isXlm ? publicKey === POOL_ADMIN : publicKey === grant.funderPublicKey);
  const needsUsdcTrustline =
    !!grant && grant.asset === 'USDC' && funder?.hasUsdcTrustline === false;

  async function enableUsdc() {
    if (!publicKey) return;
    setBusy('usdc');
    try {
      const { xdr } = await api<{ xdr: string }>('/api/trustline', {
        method: 'POST',
        body: JSON.stringify({ action: 'build' }),
      });
      const signed = await sign(xdr);
      const { txHash } = await api<{ txHash: string }>('/api/trustline', {
        method: 'POST',
        body: JSON.stringify({ action: 'submit', signedXdr: signed }),
      });
      toast.success('USDC enabled', { description: shortHash(txHash) });
      await load();
    } catch (err) {
      toast.error('Enable USDC failed', { description: msgOf(err) });
    } finally {
      setBusy(null);
    }
  }

  async function disburse() {
    if (!publicKey || !grant) return;
    setBusy('disburse');
    try {
      const { txHash } = await signedFlow<{ txHash: string }>({
        url: `/api/grants/${grant.id}/disburse`,
        buildBody: {},
        sign,
      });
      toast.success('Grant disbursed on-chain', { description: shortHash(txHash) });
      await load();
    } catch (err) {
      toast.error('Disbursement failed', { description: msgOf(err) });
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="h-72 animate-pulse rounded-xl border border-border bg-muted/40" />
      </div>
    );
  }

  if (!grant) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-2xl font-semibold">Grant not found</h1>
        <p className="mt-2 text-muted-foreground">It may have been removed or never existed.</p>
        <Button asChild className="mt-6">
          <Link href="/grants">Back to grants</Link>
        </Button>
      </div>
    );
  }

  const disbursed = grant.status === 'disbursed';

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href="/grants"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to grants
      </Link>

      <div className="mt-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant={grant.asset === 'USDC' ? 'usdc' : 'xlm'}>{grant.asset}</Badge>
              {disbursed ? (
                <Badge variant="disbursed" className="gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Disbursed
                </Badge>
              ) : (
                <Badge variant="pending" className="gap-1">
                  <Clock className="h-3.5 w-3.5" /> Pending
                </Badge>
              )}
            </div>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
              {grant.title}
            </h1>
            <p className="mt-2 max-w-prose text-muted-foreground">{grant.purpose}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Detail label="Amount">
            <span className="font-display text-2xl font-semibold">
              {fmtAmount(grant.amount, grant.asset)}
            </span>
          </Detail>
          <Detail label="Recipient">
            <a
              href={accountUrl(grant.recipientPublicKey)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
            >
              {grant.recipientLabel ? `${grant.recipientLabel} · ` : ''}
              <span className="mono">{shortAddr(grant.recipientPublicKey)}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Detail>
          <Detail label="Funder">
            <a
              href={accountUrl(grant.funderPublicKey)}
              target="_blank"
              rel="noreferrer"
              className="mono inline-flex items-center gap-1 font-medium text-brand hover:underline"
            >
              {shortAddr(grant.funderPublicKey)} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Detail>
          <Detail label="Network">
            <span className="capitalize">{grant.network}</span>
          </Detail>
        </div>

        {/* Action zone */}
        <div className="mt-8 border-t border-border pt-6">
          {disbursed ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="h-5 w-5" /> Settled on Stellar
              </div>
              <p className="mt-1 text-sm text-emerald-900/80">
                This disbursement is recorded on-chain. Anyone can verify it.
              </p>
              {grant.txHash && (
                <a
                  href={txUrl(grant.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
                >
                  <span className="mono">{shortHash(grant.txHash)}</span>
                  View on stellar.expert <ExternalLink className="h-4 w-4" />
                </a>
              )}
              <div className="mt-4">
                <Button asChild variant="outline" size="sm">
                  <Link href="/grants/new">Create another grant</Link>
                </Button>
              </div>
            </div>
          ) : !publicKey ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-border bg-secondary/40 p-5">
              <div className="flex items-center gap-2 font-medium">
                <Wallet className="h-5 w-5 text-brand" /> Connect to disburse
              </div>
              <p className="text-sm text-muted-foreground">
                {isXlm
                  ? 'XLM grants are released from the on-chain Tulong pool by the pool admin. Connect that wallet to sign.'
                  : 'Only the funder who created this grant can release it. Connect that wallet to sign the payment.'}
              </p>
              <ConnectButton />
            </div>
          ) : !canDisburse ? (
            <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-5">
              <ShieldAlert className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {isXlm
                  ? `XLM grants are released from the shared on-chain pool by the Tulong pool admin (${shortAddr(POOL_ADMIN)}). Connect that wallet to disburse.`
                  : `This grant was created by another wallet (${shortAddr(grant.funderPublicKey)}). Only that funder can disburse it.`}
              </p>
            </div>
          ) : needsUsdcTrustline ? (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-5">
              <div className="flex items-center gap-2 font-medium text-indigo-900">
                <Coins className="h-5 w-5" /> Enable USDC first
              </div>
              <p className="mt-1 text-sm text-indigo-900/80">
                Your wallet has no USDC trustline. Add it once — a single signed changeTrust — then
                disburse.
              </p>
              <Button className="mt-3" onClick={enableUsdc} disabled={busy !== null}>
                {busy === 'usdc' ? <Loader2 className="animate-spin" /> : <Coins />}
                Enable USDC
              </Button>
            </div>
          ) : (
            <div>
              <Button size="lg" className="w-full" onClick={disburse} disabled={busy !== null}>
                {busy === 'disburse' ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
                Disburse {fmtAmount(grant.amount, grant.asset)} on-chain
              </Button>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                {isXlm
                  ? 'You sign one transaction. The grant is released from the on-chain Tulong pool straight to the recipient.'
                  : 'You will sign one transaction in your wallet. Tulong never holds your funds.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/50 p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function msgOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}
