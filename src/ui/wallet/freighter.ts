import { getAddress, isConnected, requestAccess, signTransaction } from '@stellar/freighter-api';

const NETWORK = (process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? 'testnet') as 'testnet' | 'public';

// IMPORTANT: we pin signing to the APP's network passphrase, never the wallet's
// active network. A wallet sitting on Mainnet still signs a valid testnet challenge/payment.
export const APP_PASSPHRASE =
  NETWORK === 'public'
    ? 'Public Global Stellar Network ; September 2015'
    : 'Test SDF Network ; September 2015';

export async function freighterInstalled(): Promise<boolean> {
  try {
    const r = await isConnected();
    return Boolean(r?.isConnected);
  } catch {
    return false;
  }
}

function errMsg(e: unknown, fallback: string): string {
  if (!e) return fallback;
  if (typeof e === 'string') return e;
  if (typeof e === 'object' && 'message' in e && (e as { message?: string }).message) {
    return (e as { message: string }).message;
  }
  return fallback;
}

export async function connectFreighter(): Promise<string> {
  const access = await requestAccess();
  if (access.error) throw new Error(errMsg(access.error, 'Wallet access was denied.'));
  if (access.address) return access.address;
  const addr = await getAddress();
  if (addr.error) throw new Error(errMsg(addr.error, 'Could not read wallet address.'));
  if (!addr.address) throw new Error('No Stellar account found in the wallet.');
  return addr.address;
}

export async function signXdr(xdr: string, address: string): Promise<string> {
  const res = await signTransaction(xdr, {
    address,
    networkPassphrase: APP_PASSPHRASE,
  });
  if (res.error) throw new Error(errMsg(res.error, 'Signing was rejected in the wallet.'));
  if (!res.signedTxXdr) throw new Error('Wallet returned an empty signature.');
  return res.signedTxXdr;
}
