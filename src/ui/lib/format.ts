const NETWORK = (process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? 'testnet') as 'testnet' | 'public';

export function txUrl(hash: string): string {
  const net = NETWORK === 'public' ? 'public' : 'testnet';
  return `https://stellar.expert/explorer/${net}/tx/${hash}`;
}

export function accountUrl(address: string): string {
  const net = NETWORK === 'public' ? 'public' : 'testnet';
  return `https://stellar.expert/explorer/${net}/account/${address}`;
}

export function contractUrl(contractId: string): string {
  const net = NETWORK === 'public' ? 'public' : 'testnet';
  return `https://stellar.expert/explorer/${net}/contract/${contractId}`;
}

export function shortAddr(a: string, head = 5, tail = 4): string {
  if (!a) return '';
  if (a.length <= head + tail + 1) return a;
  return `${a.slice(0, head)}…${a.slice(-tail)}`;
}

export function shortHash(h: string): string {
  return `${h.slice(0, 8)}…${h.slice(-6)}`;
}

export function fmtAmount(amount: string, asset: string): string {
  const n = Number(amount);
  const s = Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 7 }) : amount;
  return `${s} ${asset}`;
}

export function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
