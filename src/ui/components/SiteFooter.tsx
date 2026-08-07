import Link from 'next/link';
import { Logo } from '@/ui/components/Logo';

export function SiteFooter() {
  return (
    <footer className="border-t border-border/70 bg-card/40">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2.5">
          <Logo className="h-6 w-6" />
          <span className="font-display text-base font-semibold">Tulong</span>
          <span className="text-sm text-muted-foreground">
            · proof-of-aid on Stellar{' '}
            {process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'public' ? 'mainnet' : 'testnet'}
          </span>
        </div>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <Link href="/grants" className="hover:text-foreground">
            Grants
          </Link>
          <Link href="/ledger" className="hover:text-foreground">
            Public ledger
          </Link>
          <Link href="/stats" className="hover:text-foreground">
            Stats
          </Link>
          <a
            href={`https://stellar.expert/explorer/${process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'public' ? 'public' : 'testnet'}`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-foreground"
          >
            Explorer
          </a>
        </nav>
      </div>
    </footer>
  );
}
