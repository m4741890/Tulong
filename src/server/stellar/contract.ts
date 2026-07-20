import { createHash } from 'node:crypto';
import {
  Account,
  Address,
  Contract,
  nativeToScVal,
  rpc,
  scValToNative,
  type Transaction,
  TransactionBuilder,
  type xdr,
} from '@stellar/stellar-sdk';
import { AppError } from '@/server/lib/http';
import { assertValidAddress } from './horizon';
import { contractIds, getNetworkPassphrase, network } from './network';

/**
 * Tulong grant-pool contract glue.
 *
 * The browser only ever *signs*. Every RPC round-trip (simulate / submit / poll)
 * runs here on the server so the client never talks to Soroban RPC directly:
 *
 *   buildFundXdr()     -> funder signs  -> submitSorobanSigned()  (deposit pool)
 *   buildDisburseXdr() -> admin signs   -> submitSorobanSigned()  (release grant)
 *   getPoolState() / getDisbursement()  -> read-only simulation, no signature
 */

const DECIMALS = 7; // XLM SAC minor units (stroops).
// Inclusion-fee cap (stroops), well above BASE_FEE so a deposit / disburse is
// not dropped under testnet congestion. Soroban resource fees are added on top
// by assembleTransaction; this is only the max inclusion fee we will pay.
const INCLUSION_FEE = '1000000';

function server(): rpc.Server {
  const url = network.rpcUrl;
  return new rpc.Server(url, { allowHttp: url.startsWith('http://') });
}

function poolContract(): Contract {
  if (!contractIds.grantPool) {
    throw new AppError('INTERNAL', 'Grant-pool contract id is not configured.', 500);
  }
  return new Contract(contractIds.grantPool);
}

/** Deterministic 32-byte receipt key = sha256(grant id). Matches the contract. */
export function grantRef(grantId: string): Buffer {
  return createHash('sha256').update(grantId, 'utf8').digest();
}

function grantRefScVal(grantId: string): xdr.ScVal {
  return nativeToScVal(grantRef(grantId), { type: 'bytes' });
}

/** Decimal amount string ("1.5") -> i128 stroops bigint. */
export function toStroops(amount: string): bigint {
  const [whole, frac = ''] = amount.split('.');
  const padded = (frac + '0'.repeat(DECIMALS)).slice(0, DECIMALS);
  return BigInt(whole || '0') * 10n ** BigInt(DECIMALS) + BigInt(padded || '0');
}

/** stroops bigint -> trimmed decimal string ("12.5"). */
export function fromStroops(stroops: bigint): string {
  const neg = stroops < 0n;
  const v = neg ? -stroops : stroops;
  const base = 10n ** BigInt(DECIMALS);
  const whole = v / base;
  const frac = (v % base).toString().padStart(DECIMALS, '0').replace(/0+$/, '');
  return `${neg ? '-' : ''}${whole}${frac ? `.${frac}` : ''}`;
}

async function buildAssembled(source: string, op: xdr.Operation): Promise<string> {
  const account = await server().getAccount(source);
  const tx = new TransactionBuilder(account, {
    fee: INCLUSION_FEE,
    networkPassphrase: getNetworkPassphrase(),
  })
    .addOperation(op)
    .setTimeout(180)
    .build();

  const sim = await server().simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new AppError('INVALID_INPUT', `Simulation failed: ${sim.error}`, 400);
  }
  return rpc.assembleTransaction(tx, sim).build().toXDR();
}

/** Build an UNSIGNED, simulation-assembled `fund` tx for the funder to sign. */
export async function buildFundXdr(params: { funder: string; amount: string }): Promise<string> {
  assertValidAddress(params.funder);
  const op = poolContract().call(
    'fund',
    new Address(params.funder).toScVal(),
    nativeToScVal(toStroops(params.amount), { type: 'i128' }),
  );
  return buildAssembled(params.funder, op);
}

/** Build an UNSIGNED, simulation-assembled `disburse` tx for the admin to sign. */
export async function buildDisburseXdr(params: {
  grantId: string;
  admin: string;
  recipient: string;
  amount: string;
}): Promise<string> {
  assertValidAddress(params.admin);
  assertValidAddress(params.recipient);
  const op = poolContract().call(
    'disburse',
    grantRefScVal(params.grantId),
    new Address(params.admin).toScVal(),
    new Address(params.recipient).toScVal(),
    nativeToScVal(toStroops(params.amount), { type: 'i128' }),
  );
  return buildAssembled(params.admin, op);
}

/** Submit a signed Soroban tx and poll until it lands. Re-injects on drops. */
export async function submitSorobanSigned(signedXdr: string): Promise<string> {
  let tx: Transaction;
  try {
    tx = TransactionBuilder.fromXDR(signedXdr, getNetworkPassphrase()) as Transaction;
  } catch {
    throw new AppError('INVALID_INPUT', 'Signed transaction could not be decoded.', 400);
  }
  const srv = server();
  let sent = await srv.sendTransaction(tx);
  // TRY_AGAIN_LATER and a txBadSeq ERROR are transient: the admin account moved
  // under us (e.g. a fund tx landed first). Signal the client to rebuild with a
  // fresh sequence and resubmit — the signature is over the stale seq, so it
  // cannot be salvaged server-side.
  if (sent.status === 'TRY_AGAIN_LATER') {
    throw new AppError('TX_RETRY', 'Network busy — please retry the transaction.', 409);
  }
  if (sent.status === 'ERROR') {
    const code = errorResultCode(sent.errorResult);
    if (code === 'txBadSeq' || code === 'txTooLate') {
      throw new AppError('TX_RETRY', 'Sequence moved — rebuilding the transaction.', 409);
    }
    throw new AppError('CONFLICT', `Transaction rejected${code ? `: ${code}` : ''}.`, 409);
  }
  const hash = sent.hash;
  for (let i = 0; i < 26; i++) {
    const got = await srv.getTransaction(hash);
    if (got.status === 'SUCCESS') return hash;
    if (got.status === 'FAILED') {
      throw new AppError('CONFLICT', `Transaction ${hash} failed on-chain.`, 409);
    }
    // Still NOT_FOUND — testnet drops Soroban txs under load. Re-inject the same
    // (idempotent) envelope every ~4.5s so a dropped tx still gets a ledger.
    if (i > 0 && i % 3 === 0) {
      sent = await srv.sendTransaction(tx).catch(() => sent);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new AppError('INTERNAL', `Timed out waiting for ${hash}.`, 504);
}

/** Best-effort transaction result code from a sendTransaction ERROR envelope. */
function errorResultCode(errorResult: unknown): string {
  try {
    const r = errorResult as { result?: () => { switch: () => { name: string } } };
    return r?.result?.().switch().name ?? '';
  } catch {
    return '';
  }
}

function readSource(): Account {
  // Read-only simulations need a valid source account; the admin always exists.
  return new Account(contractIds.admin, '0');
}

export type PoolState = {
  contractId: string;
  admin: string;
  balance: string; // decimal XLM
  totalDisbursed: string; // decimal XLM
  count: number;
};

async function simulateNative<T>(method: string, ...args: xdr.ScVal[]): Promise<T> {
  const op = poolContract().call(method, ...args);
  const tx = new TransactionBuilder(readSource(), {
    fee: INCLUSION_FEE,
    networkPassphrase: getNetworkPassphrase(),
  })
    .addOperation(op)
    .setTimeout(60)
    .build();
  const sim = await server().simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new AppError('INTERNAL', `Read ${method} failed: ${sim.error}`, 502);
  }
  const retval = sim.result?.retval;
  if (!retval) throw new AppError('INTERNAL', `Read ${method} returned nothing.`, 502);
  return scValToNative(retval) as T;
}

/** Read pool balance + lifetime totals from the contract (no signature). */
export async function getPoolState(): Promise<PoolState> {
  const [balance, totalOut, count] = await Promise.all([
    simulateNative<bigint>('pool_balance'),
    simulateNative<bigint>('total_disbursed'),
    simulateNative<bigint>('total_disbursements'),
  ]);
  return {
    contractId: contractIds.grantPool,
    admin: contractIds.admin,
    balance: fromStroops(BigInt(balance)),
    totalDisbursed: fromStroops(BigInt(totalOut)),
    count: Number(count),
  };
}

export type DisbursementReceipt = { recipient: string; amount: string; ledger: number };

/** Read a single on-chain receipt. Null if the grant has not been disbursed. */
export async function getDisbursement(grantId: string): Promise<DisbursementReceipt | null> {
  const op = poolContract().call('get_disbursement', grantRefScVal(grantId));
  const tx = new TransactionBuilder(readSource(), {
    fee: INCLUSION_FEE,
    networkPassphrase: getNetworkPassphrase(),
  })
    .addOperation(op)
    .setTimeout(60)
    .build();

  let sim = await server().simulateTransaction(tx);
  for (let i = 0; i < 5 && rpc.Api.isSimulationError(sim); i++) {
    await new Promise((r) => setTimeout(r, 2000));
    sim = await server().simulateTransaction(tx);
  }
  if (rpc.Api.isSimulationError(sim)) return null; // DisbursementNotFound traps -> absent
  const retval = sim.result?.retval;
  if (!retval) return null;
  const native = scValToNative(retval) as { recipient: string; amount: bigint; ledger: number };
  return {
    recipient: native.recipient,
    amount: fromStroops(BigInt(native.amount)),
    ledger: Number(native.ledger),
  };
}
