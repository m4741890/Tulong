import { z } from 'zod';
import { ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withAuth } from '@/server/middleware/withAuth';
import { withError } from '@/server/middleware/withError';
import { buildFundXdr, getPoolState, submitSorobanSigned } from '@/server/stellar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// On-chain Soroban submit + poll can take a while under testnet congestion.
export const maxDuration = 60;

const amountRe = /^\d+(\.\d{1,7})?$/;

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('build'),
    amount: z
      .string()
      .trim()
      .regex(amountRe, 'Amount must be a positive number (max 7 decimals).')
      .refine((v) => Number(v) > 0, 'Amount must be greater than zero.'),
  }),
  z.object({ action: z.literal('submit'), signedXdr: z.string().min(1) }),
]);

// Public read: pool balance + lifetime totals straight from the contract.
export const GET = compose(withError)(async () => {
  const pool = await getPoolState();
  return ok({ pool });
});

// Top up the on-chain pool. Any connected wallet may fund; it signs the deposit.
export const POST = compose(
  withError,
  withAuth,
)(async (req, ctx) => {
  const funder = ctx.publicKey as string;
  const body = schema.parse(await req.json());

  if (body.action === 'build') {
    const xdr = await buildFundXdr({ funder, amount: body.amount });
    return ok({ xdr });
  }
  const txHash = await submitSorobanSigned(body.signedXdr);
  const pool = await getPoolState();
  return ok({ txHash, pool });
});
