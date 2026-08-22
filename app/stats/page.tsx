'use client';

import { Banknote, HandCoins, Send, Users, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/ui/components/ui/button';
import { api } from '@/ui/lib/api';
import type { Stats } from '@/ui/types';

type PoolState = {
  pool: { contractId: string; balance: string; totalDisbursed: string; count: number };
};

export default function StatsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [pool, setPool] = useState<PoolState['pool'] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<Stats>('/api/stats')
      .then(setStats)
      .catch(() => setFailed(true));
    api<PoolState>('/api/pool')
      .then((res) => setPool(res.pool))
      .catch(() => setPool(null));
  }, []);

  const cards = stats
    ? [
        {
          icon: <Wallet className="h-5 w-5" />,
          label: 'Wallets connected',
          value: stats.uniqueWallets,
        },
        { icon: <Send className="h-5 w-5" />, label: 'Wallet sign-ins', value: stats.logins },
        {
          icon: <HandCoins className="h-5 w-5" />,
          label: 'Grants committed',
          value: stats.grantsCreated,
        },
        {
          icon: <Banknote className="h-5 w-5" />,
          label: 'Grants disbursed',
          value: stats.grantsDisbursed,
        },
        {
          icon: <Users className="h-5 w-5" />,
          label: 'Recipients reached',
          value: stats.recipientsReached,
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Impact, measured</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Live counts of real interactions on Tulong — wallet sessions and on-chain grant activity.
        Internal demo keys are excluded so these numbers reflect genuine use.
      </p>

      {failed ? (
        <div className="mt-8 rounded-xl border border-border bg-card p-6 text-muted-foreground">
          Could not load stats right now. Please refresh.
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(stats ? cards : Array.from({ length: 5 })).map((c, i) => (
              <div key={i} className="rounded-xl border border-border bg-card p-6 shadow-sm">
                {stats ? (
                  <>
                    <div className="flex items-center gap-2 text-brand">
                      {(c as { icon: React.ReactNode }).icon}
                      <span className="text-sm font-medium text-muted-foreground">
                        {(c as { label: string }).label}
                      </span>
                    </div>
                    <div className="mt-3 font-display text-4xl font-semibold tracking-tight">
                      {(c as { value: number }).value}
                    </div>
                  </>
                ) : (
                  <div className="h-16 animate-pulse rounded bg-muted/40" />
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <ValueCard
              label="XLM disbursed"
              value={stats ? `${stats.disbursedXlm || '0'} XLM` : '—'}
            />
            <ValueCard
              label="USDC disbursed"
              value={stats ? `${stats.disbursedUsdc || '0'} USDC` : '—'}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <ValueCard
              label="Pool balance (on-chain)"
              value={pool ? `${pool.balance} XLM` : '—'}
            />
            <ValueCard
              label="Total deposited to pool"
              value={pool ? `${pool.count} deposits` : '—'}
            />
            <ValueCard
              label="Released from pool"
              value={pool ? `${pool.totalDisbursed} XLM` : '—'}
            />
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/grants/new">Create a grant</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/ledger">View public ledger</Link>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function ValueCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-gradient-to-br from-secondary/40 to-card p-6 shadow-sm">
      <div className="text-sm font-medium text-muted-foreground">{label}</div>
      <div className="mt-2 font-display text-3xl font-semibold tracking-tight">{value}</div>
    </div>
  );
}
