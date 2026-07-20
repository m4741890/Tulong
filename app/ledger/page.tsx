'use client';

import { ExternalLink, ScrollText } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge } from '@/ui/components/ui/badge';
import { Button } from '@/ui/components/ui/button';
import { api } from '@/ui/lib/api';
import { fmtAmount, shortAddr, shortHash, timeAgo, txUrl } from '@/ui/lib/format';
import type { Grant } from '@/ui/types';

export default function LedgerPage() {
  const [entries, setEntries] = useState<Grant[] | null>(null);

  useEffect(() => {
    api<{ entries: Grant[] }>('/api/ledger')
      .then((d) => setEntries(d.entries))
      .catch(() => setEntries([]));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-brand">
          <ScrollText className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Public ledger</h1>
          <p className="text-muted-foreground">
            Every disbursed grant, with its on-chain transaction hash.
          </p>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-xl border border-border bg-card">
        {entries === null ? (
          <div className="space-y-px">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-16 animate-pulse bg-muted/40" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
            <h2 className="font-display text-xl font-semibold">The ledger is empty</h2>
            <p className="max-w-md text-muted-foreground">
              Once a grant is disbursed on-chain it appears here with a verifiable receipt.
            </p>
            <Button asChild>
              <Link href="/grants/new">Create the first grant</Link>
            </Button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Grant</th>
                <th className="px-4 py-3 font-medium">Recipient</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Receipt</th>
                <th className="px-4 py-3 text-right font-medium">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {entries.map((g) => (
                <tr key={g.id} className="hover:bg-secondary/20">
                  <td className="px-4 py-3">
                    <Link href={`/grants/${g.id}`} className="font-medium hover:text-brand">
                      {g.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="mono text-muted-foreground">
                      {g.recipientLabel ? `${g.recipientLabel} · ` : ''}
                      {shortAddr(g.recipientPublicKey)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={g.asset === 'USDC' ? 'usdc' : 'xlm'} className="font-medium">
                      {fmtAmount(g.amount, g.asset)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {g.txHash ? (
                      <a
                        href={txUrl(g.txHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="mono inline-flex items-center gap-1 text-brand hover:underline"
                      >
                        {shortHash(g.txHash)} <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-muted-foreground">
                    {timeAgo(g.disbursedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
