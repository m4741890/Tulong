import { BASE_FEE, Memo, Operation, StrKey, TransactionBuilder } from '@stellar/stellar-sdk';
import { env, USDC_ASSET_ISSUER_VALUE } from '@/server/config/env';
import { stellar } from '@/server/config/stellar';
import { AppError } from '@/server/lib/http';
import { type AssetCode, resolveAsset } from './network';

/**
 * Horizon-side helpers: account snapshots, USDC trustline enablement, USDC
 * direct payments, and signed-tx submission. The grant-pool XLM flow lives in
 * `./contract.ts`; this file covers the classic-Stellar paths (USDC opt-in).
 */

export type { AssetCode } from './network';
export { resolveAsset } from './network';

export function assertValidAddress(addr: string): void {
  if (!StrKey.isValidEd25519PublicKey(addr)) {
    throw new AppError(
      'INVALID_PUBLIC_KEY',
      'That Stellar address is not valid (must start with G).',
      400,
    );
  }
}

type HorizonBalance = {
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
  balance: string;
};

export type AccountSnapshot = {
  exists: boolean;
  xlm: string;
  usdc: string | null; // null = no USDC trustline
  hasUsdcTrustline: boolean;
};

export async function getAccountSnapshot(publicKey: string): Promise<AccountSnapshot> {
  try {
    const acc = await stellar.server.loadAccount(publicKey);
    const balances = acc.balances as HorizonBalance[];
    let xlm = '0';
    let usdc: string | null = null;
    for (const b of balances) {
      if (b.asset_type === 'native') xlm = b.balance;
      if (
        (b.asset_type === 'credit_alphanum4' || b.asset_type === 'credit_alphanum12') &&
        b.asset_code === env.USDC_ASSET_CODE &&
        b.asset_issuer === USDC_ASSET_ISSUER_VALUE
      ) {
        usdc = b.balance;
      }
    }
    return { exists: true, xlm, usdc, hasUsdcTrustline: usdc !== null };
  } catch {
    return { exists: false, xlm: '0', usdc: null, hasUsdcTrustline: false };
  }
}

/** Build an unsigned USDC payment tx (source = funder). Returns base64 XDR. */
export async function buildPaymentXdr(params: {
  source: string;
  destination: string;
  asset: AssetCode;
  amount: string;
  memo?: string;
}): Promise<string> {
  assertValidAddress(params.source);
  assertValidAddress(params.destination);

  let account: Awaited<ReturnType<typeof stellar.server.loadAccount>>;
  try {
    account = await stellar.server.loadAccount(params.source);
  } catch {
    throw new AppError(
      'INVALID_INPUT',
      'Your wallet account is not funded yet on testnet. Fund it with Friendbot first.',
      400,
    );
  }

  if (params.asset === 'USDC') {
    const snap = await getAccountSnapshot(params.source);
    if (!snap.hasUsdcTrustline) {
      throw new AppError(
        'CONFLICT',
        'Your wallet has no USDC trustline. Enable USDC first, then disburse.',
        409,
      );
    }
  }

  const asset = resolveAsset(params.asset);
  const builder = new TransactionBuilder(account, {
    fee: String(Number(BASE_FEE) * 2),
    networkPassphrase: stellar.passphrase,
  }).addOperation(
    Operation.payment({ destination: params.destination, asset, amount: params.amount }),
  );

  if (params.memo && params.memo.trim()) {
    builder.addMemo(Memo.text(params.memo.trim().slice(0, 28)));
  }

  return builder.setTimeout(180).build().toXDR();
}

/** Build an unsigned changeTrust tx to enable USDC for the given account. */
export async function buildEnableUsdcXdr(source: string): Promise<string> {
  assertValidAddress(source);
  let account: Awaited<ReturnType<typeof stellar.server.loadAccount>>;
  try {
    account = await stellar.server.loadAccount(source);
  } catch {
    throw new AppError(
      'INVALID_INPUT',
      'Your wallet account is not funded yet on testnet. Fund it with Friendbot first.',
      400,
    );
  }
  const usdc = resolveAsset('USDC');
  return new TransactionBuilder(account, {
    fee: String(Number(BASE_FEE) * 2),
    networkPassphrase: stellar.passphrase,
  })
    .addOperation(Operation.changeTrust({ asset: usdc }))
    .setTimeout(180)
    .build()
    .toXDR();
}

/** Submit a signed (classic) XDR to Horizon. Returns the real tx hash. */
export async function submitSignedXdr(signedXdr: string, expectedSource?: string): Promise<string> {
  let tx: ReturnType<typeof TransactionBuilder.fromXDR>;
  try {
    tx = TransactionBuilder.fromXDR(signedXdr, stellar.passphrase);
  } catch {
    throw new AppError('INVALID_INPUT', 'Signed transaction could not be decoded.', 400);
  }
  if (expectedSource && 'source' in tx && tx.source !== expectedSource) {
    throw new AppError('FORBIDDEN', 'Signed transaction source does not match your wallet.', 403);
  }
  try {
    const res = await stellar.server.submitTransaction(tx);
    return res.hash;
  } catch (err: unknown) {
    const codes = extractResultCodes(err);
    throw new AppError(
      'CONFLICT',
      `On-chain submission failed${codes ? `: ${codes}` : ''}. Check funding, trustline and network.`,
      409,
      codes,
    );
  }
}

function extractResultCodes(err: unknown): string {
  const e = err as {
    response?: {
      data?: { extras?: { result_codes?: { transaction?: string; operations?: string[] } } };
    };
  };
  const rc = e?.response?.data?.extras?.result_codes;
  if (!rc) return '';
  const ops = rc.operations?.join(',') ?? '';
  return [rc.transaction, ops].filter(Boolean).join(' / ');
}
