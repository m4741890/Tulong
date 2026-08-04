'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { toast } from 'sonner';
import { api } from '@/ui/lib/api';
import { connectFreighter, signXdr } from '@/ui/wallet/freighter';

type WalletState = {
  publicKey: string | null;
  connecting: boolean;
  ready: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  sign: (xdr: string) => Promise<string>;
};

const WalletContext = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [ready, setReady] = useState(false);

  // Restore session on load.
  useEffect(() => {
    api<{ publicKey: string | null }>('/api/auth/me')
      .then((d) => setPublicKey(d.publicKey))
      .catch(() => setPublicKey(null))
      .finally(() => setReady(true));
  }, []);

  const sign = useCallback(
    async (xdr: string) => {
      if (!publicKey) throw new Error('Connect a wallet first.');
      return signXdr(xdr, publicKey);
    },
    [publicKey],
  );

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      const address = await connectFreighter();
      // SEP-10 style challenge → sign → verify, pinned to the app network.
      const challenge = await api<{ txXdr: string }>('/api/auth/challenge', {
        method: 'POST',
        body: JSON.stringify({ publicKey: address }),
      });
      const signed = await signXdr(challenge.txXdr, address);
      await api<{ publicKey: string }>('/api/auth/verify', {
        method: 'POST',
        body: JSON.stringify({ publicKey: address, signedTxXdr: signed }),
      });
      setPublicKey(address);
      toast.success('Wallet connected', { description: 'You can now create and disburse grants.' });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not connect wallet.';
      toast.error('Connect failed', { description: msg });
      throw e;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    setPublicKey(null);
    toast('Disconnected');
  }, []);

  const value = useMemo<WalletState>(
    () => ({ publicKey, connecting, ready, connect, disconnect, sign }),
    [publicKey, connecting, ready, connect, disconnect, sign],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider');
  return ctx;
}
