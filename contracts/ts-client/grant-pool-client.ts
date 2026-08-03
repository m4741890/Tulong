/**
 * Minimal TypeScript reference client for the Tulong grant-pool contract.
 *
 * The production app talks to the contract through `src/server/stellar/contract.ts`
 * (server builds the invoke XDR; Freighter signs; server submits + polls Soroban
 * RPC). This standalone file documents the exact argument encoding for each
 * entrypoint so the contract can be driven from any Node script with
 * `@stellar/stellar-sdk`.
 *
 *   initialize(admin, token)
 *   fund(funder, amount) -> i128 (new pool balance)
 *   disburse(grant_ref, admin, recipient, amount) -> i128 (amount paid)
 *   get_disbursement(grant_ref) -> { recipient, amount, ledger }
 *   pool_balance() -> i128
 */
import { createHash } from 'node:crypto';
import { Address, nativeToScVal, type xdr } from '@stellar/stellar-sdk';

export const TESTNET = {
  contractId: 'CD3L2PE7QLI6VYCYTJUIL7Q33VSE75JXTST5OVSTT2RKWFHQPAJ2EO7P',
  nativeSac: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
  admin: 'GBL5RJKF4QNJ4ZPLJZ7PS7K5A4J44VEZJRV2CRTFFDRVSY2N76AIIE47',
  rpcUrl: 'https://soroban-testnet.stellar.org',
  passphrase: 'Test SDF Network ; September 2015',
};

/** Disbursement key = sha256(grant id) as a 32-byte ScVal. Matches the server. */
export function grantRefScVal(grantId: string): xdr.ScVal {
  return nativeToScVal(createHash('sha256').update(grantId, 'utf8').digest(), { type: 'bytes' });
}

export function fundArgs(p: { funder: string; amount: bigint }): xdr.ScVal[] {
  return [new Address(p.funder).toScVal(), nativeToScVal(p.amount, { type: 'i128' })];
}

export function disburseArgs(p: {
  grantId: string;
  admin: string;
  recipient: string;
  amount: bigint;
}): xdr.ScVal[] {
  return [
    grantRefScVal(p.grantId),
    new Address(p.admin).toScVal(),
    new Address(p.recipient).toScVal(),
    nativeToScVal(p.amount, { type: 'i128' }),
  ];
}
