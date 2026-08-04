'use client';

import { Loader2, LogOut, Wallet } from 'lucide-react';
import { Button } from '@/ui/components/ui/button';
import { shortAddr } from '@/ui/lib/format';
import { useWallet } from '@/ui/wallet/WalletProvider';

export function ConnectButton({ size = 'default' }: { size?: 'default' | 'sm' | 'lg' }) {
  const { publicKey, connect, disconnect, connecting, ready } = useWallet();

  if (!ready) {
    return (
      <Button size={size} variant="outline" disabled>
        <Loader2 className="animate-spin" /> Loading
      </Button>
    );
  }

  if (publicKey) {
    return (
      <div className="flex items-center gap-2">
        <span
          className="hidden rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-xs font-medium text-secondary-foreground sm:inline mono"
          title={publicKey}
        >
          {shortAddr(publicKey)}
        </span>
        <Button size={size} variant="ghost" onClick={() => disconnect()} aria-label="Disconnect">
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Disconnect</span>
        </Button>
      </div>
    );
  }

  return (
    <Button size={size} onClick={() => connect().catch(() => {})} disabled={connecting}>
      {connecting ? <Loader2 className="animate-spin" /> : <Wallet />}
      {connecting ? 'Connecting…' : 'Connect wallet'}
    </Button>
  );
}
