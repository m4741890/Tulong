'use client';

import { Plus, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { GrantCard } from '@/ui/components/GrantCard';
import { Button } from '@/ui/components/ui/button';
import { api } from '@/ui/lib/api';
import { cn } from '@/ui/lib/utils';
import type { Grant } from '@/ui/types';
import { useWallet } from '@/ui/wallet/WalletProvider';

type Filter = 'all' | 'mine' | 'pending' | 'disbursed';

export default function GrantsPage() {
  const { publicKey } = useWallet();
  const [grants, setGrants] = useState<Grant[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    api<{ grants: Grant[] }>('/api/grants')
      .then((d) => setGrants(d.grants))
      .catch(() => setGrants([]));
  }, []);

  const filtered = useMemo(() => {
    if (!grants) return null;
    switch (filter) {
      case 'mine':
        return grants.filter((g) => g.funderPublicKey === publicKey);
      case 'pending':
        return grants.filter((g) => g.status === 'pending');
      case 'disbursed':
        return grants.filter((g) => g.status === 'disbursed');
      default:
        return grants;
    }
  }, [grants, filter, publicKey]);

  const tabs: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All grants' },
    { id: 'pending', label: 'Pending' },
    { id: 'disbursed', label: 'Disbursed' },
    ...(publicKey ? [{ id: 'mine' as Filter, label: 'My grants' }] : []),
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Grants</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Every committed and disbursed relief grant on Tulong. Browse freely — connect a wallet
            only when you want to create or release one.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/grants/new">
            <Plus /> New grant
          </Link>
        </Button>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
              filter === t.id
                ? 'border-brand bg-brand text-white'
                : 'border-border bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {filtered === null ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-xl border border-border bg-muted/40"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
            <h2 className="font-display text-xl font-semibold">
              {filter === 'mine' ? 'You have no grants yet' : 'No grants here yet'}
            </h2>
            <p className="max-w-md text-muted-foreground">
              {filter === 'mine'
                ? 'Create your first grant and disburse it on-chain in a couple of taps.'
                : 'Be the first to commit a relief grant and leave a verifiable on-chain receipt.'}
            </p>
            <Button asChild>
              <Link href="/grants/new">
                <Plus /> Create a grant
              </Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((g) => (
              <GrantCard key={g.id} grant={g} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
