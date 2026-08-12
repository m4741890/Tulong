'use client';

import { ArrowRight, BadgeCheck, FileSignature, Radio, ShieldCheck, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge } from '@/ui/components/ui/badge';
import { Button } from '@/ui/components/ui/button';
import { api } from '@/ui/lib/api';
import { fmtAmount, shortAddr, timeAgo, txUrl } from '@/ui/lib/format';
import type { Grant, Stats } from '@/ui/types';

export default function HomePage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<Grant[] | null>(null);

  useEffect(() => {
    api<Stats>('/api/stats')
      .then(setStats)
      .catch(() => setStats(null));
    api<{ grants: Grant[] }>('/api/grants')
      .then((d) => setRecent(d.grants.filter((g) => g.status === 'disbursed').slice(0, 5)))
      .catch(() => setRecent([]));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="tulong-hero border-b border-border/60">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
          <div className="flex flex-col justify-center">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand/30 bg-card px-3 py-1 text-xs font-semibold text-brand">
              <ShieldCheck className="h-3.5 w-3.5" /> Proof-of-aid · Stellar{' '}
              {process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'public' ? 'mainnet' : 'testnet'}
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Every micro-grant,
              <br />
              <span className="text-brand">a receipt anyone can verify.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Tulong is a relief ledger. Commit a grant to a recipient, sign once with your wallet,
              and the disbursement settles on-chain — leaving a public transaction hash instead of a
              spreadsheet nobody can audit.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/grants/new">
                  Create a grant <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/ledger">See the public ledger</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Default asset is XLM — works for any funded wallet, no trustline. USDC is one tap
              away.
            </p>
          </div>

          {/* Live stats card */}
          <div className="flex items-center">
            <div className="w-full rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">Network impact</h2>
                <Badge variant="secondary" className="gap-1">
                  <Radio className="h-3 w-3" /> live
                </Badge>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-4">
                <Stat
                  label="Grants disbursed"
                  value={stats ? String(stats.grantsDisbursed) : '—'}
                />
                <Stat
                  label="Recipients reached"
                  value={stats ? String(stats.recipientsReached) : '—'}
                />
                <Stat label="XLM released" value={stats ? stats.disbursedXlm || '0' : '—'} />
                <Stat label="USDC released" value={stats ? stats.disbursedUsdc || '0' : '—'} />
              </div>
              <Link
                href="/stats"
                className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
              >
                Full impact stats <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-2xl font-semibold sm:text-3xl">
          Three steps, one receipt
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          A funded on-chain pool, released by signature. Tulong holds no keys — the grant-pool
          Soroban contract custodies the XLM and pays the recipient when the admin signs.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Step
            icon={<Wallet className="h-5 w-5" />}
            n="01"
            title="Connect"
            body={`Link a Stellar wallet. A SEP-10 challenge proves the key is yours — signing is pinned to ${process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'public' ? 'mainnet' : 'testnet'}.`}
          />
          <Step
            icon={<FileSignature className="h-5 w-5" />}
            n="02"
            title="Fund & commit"
            body="Deposit XLM into the on-chain pool, then name the purpose, recipient and amount. XLM is the default; USDC is one tap away. The grant is logged as pending."
          />
          <Step
            icon={<BadgeCheck className="h-5 w-5" />}
            n="03"
            title="Disburse on-chain"
            body="One signature invokes the grant-pool contract, releasing the XLM straight to the recipient. Tulong records the real transaction hash — verifiable on stellar.expert forever."
          />
        </div>
      </section>

      {/* Recent ledger */}
      <section className="border-t border-border/60 bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold sm:text-3xl">
                Latest disbursements
              </h2>
              <p className="mt-2 text-muted-foreground">Settled grants, straight from the chain.</p>
            </div>
            <Link
              href="/ledger"
              className="hidden items-center gap-1 text-sm font-medium text-brand hover:underline sm:inline-flex"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
            {recent === null ? (
              <div className="space-y-px">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-16 animate-pulse bg-muted/40" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <p className="text-muted-foreground">
                  No disbursements yet. Be the first to leave an on-chain receipt.
                </p>
                <Button asChild>
                  <Link href="/grants/new">Create a grant</Link>
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recent.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0">
                      <Link href={`/grants/${g.id}`} className="font-medium hover:text-brand">
                        {g.title}
                      </Link>
                      <div className="text-xs text-muted-foreground">
                        to <span className="mono">{shortAddr(g.recipientPublicKey)}</span> ·{' '}
                        {timeAgo(g.disbursedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="whitespace-nowrap font-display font-semibold">
                        {fmtAmount(g.amount, g.asset)}
                      </span>
                      {g.txHash && (
                        <a
                          href={txUrl(g.txHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="hidden text-xs font-medium text-brand hover:underline sm:inline mono"
                        >
                          {g.txHash.slice(0, 8)}…
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/60 p-4">
      <div className="font-display text-2xl font-semibold tracking-tight text-foreground">
        {value}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function Step({
  icon,
  n,
  title,
  body,
}: {
  icon: React.ReactNode;
  n: string;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-brand">
          {icon}
        </span>
        <span className="font-display text-sm font-semibold text-muted-foreground">{n}</span>
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
