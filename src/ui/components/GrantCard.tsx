import { ArrowUpRight, CheckCircle2, Clock } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/ui/components/ui/badge';
import { fmtAmount, shortAddr, timeAgo } from '@/ui/lib/format';
import type { Grant } from '@/ui/types';

export function GrantCard({ grant }: { grant: Grant }) {
  const disbursed = grant.status === 'disbursed';
  return (
    <Link
      href={`/grants/${grant.id}`}
      className="group flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-semibold text-foreground">
            {grant.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{grant.purpose}</p>
        </div>
        <Badge variant={grant.asset === 'USDC' ? 'usdc' : 'xlm'}>{grant.asset}</Badge>
      </div>

      <div className="mt-auto flex items-end justify-between gap-3">
        <div>
          <div className="font-display text-2xl font-semibold tracking-tight text-foreground">
            {fmtAmount(grant.amount, grant.asset)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            to {grant.recipientLabel ? `${grant.recipientLabel} · ` : ''}
            <span className="mono">{shortAddr(grant.recipientPublicKey)}</span>
          </div>
        </div>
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

      <div className="flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground">
        <span>{timeAgo(disbursed ? grant.disbursedAt : grant.createdAt)}</span>
        <span className="inline-flex items-center gap-1 font-medium text-brand opacity-0 transition group-hover:opacity-100">
          Open <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
