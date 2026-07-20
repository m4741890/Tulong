import { ApiError, api } from '@/ui/lib/api';

/**
 * Drive a build -> sign -> submit on-chain flow against one API route.
 *
 * The server builds an unsigned XDR, the wallet signs it, the server submits and
 * polls Soroban RPC. If submission comes back TX_RETRY (txBadSeq / TRY_AGAIN —
 * the admin account moved under us when a fund landed first), we rebuild with a
 * fresh sequence and re-sign, up to a few attempts. The signature is over the
 * stale sequence, so the rebuild has to happen here on the client.
 */
export async function signedFlow<T>(opts: {
  url: string;
  buildBody: Record<string, unknown>;
  sign: (xdr: string) => Promise<string>;
  attempts?: number;
}): Promise<T> {
  const attempts = opts.attempts ?? 3;
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const { xdr } = await api<{ xdr: string }>(opts.url, {
        method: 'POST',
        body: JSON.stringify({ action: 'build', ...opts.buildBody }),
      });
      const signed = await opts.sign(xdr);
      return await api<T>(opts.url, {
        method: 'POST',
        body: JSON.stringify({ action: 'submit', signedXdr: signed }),
      });
    } catch (err) {
      lastErr = err;
      if (err instanceof ApiError && err.code === 'TX_RETRY' && i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}
