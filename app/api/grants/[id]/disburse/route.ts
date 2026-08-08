import { z } from 'zod';
import { env } from '@/server/config/env';
import { AppError, ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withAuth } from '@/server/middleware/withAuth';
import { withError } from '@/server/middleware/withError';
import { grantService } from '@/server/service/grant.service';
import {
  buildDisburseXdr,
  buildPaymentXdr,
  getDisbursement,
  submitSignedXdr,
  submitSorobanSigned,
} from '@/server/stellar';

export const runtime = 'nodejs';
// On-chain Soroban submit + poll can take a while under testnet congestion.
export const maxDuration = 60;

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('build') }),
  z.object({ action: z.literal('submit'), signedXdr: z.string().min(1) }),
]);

export const POST = compose(
  withError,
  withAuth,
)(async (req, ctx) => {
  const { id } = (await ctx.params) as { id: string };
  const caller = ctx.publicKey as string;
  const grant = await grantService.get(id);

  if (grant.status === 'disbursed') {
    throw new AppError('CONFLICT', 'This grant has already been disbursed.', 409);
  }

  const body = schema.parse(await req.json());
  const isXlm = grant.asset === 'XLM';

  // XLM grants settle through the on-chain Tulong grant-pool contract — only the
  // pool admin can release pool funds. USDC grants settle as a direct payment
  // from the grant's own funder wallet.
  if (isXlm) {
    if (caller !== env.GRANT_POOL_ADMIN_PUBLIC_KEY) {
      throw new AppError(
        'FORBIDDEN',
        'Only the Tulong pool admin can disburse XLM grants from the on-chain pool.',
        403,
      );
    }
    if (body.action === 'build') {
      const xdr = await buildDisburseXdr({
        grantId: grant.id,
        admin: caller,
        recipient: grant.recipientPublicKey,
        amount: grant.amount,
      });
      return ok({ xdr });
    }
    const txHash = await submitSorobanSigned(body.signedXdr);
    // Confirm the on-chain receipt exists before marking the grant disbursed.
    await getDisbursement(grant.id);
    const updated = await grantService.markDisbursed(id, txHash);
    return ok({ grant: updated, txHash });
  }

  // USDC path (direct payment from the funder).
  if (grant.funderPublicKey !== caller) {
    throw new AppError('FORBIDDEN', 'Only the funder who created this grant can disburse it.', 403);
  }
  if (body.action === 'build') {
    const xdr = await buildPaymentXdr({
      source: caller,
      destination: grant.recipientPublicKey,
      asset: 'USDC',
      amount: grant.amount,
      memo: 'Tulong grant',
    });
    return ok({ xdr });
  }
  const txHash = await submitSignedXdr(body.signedXdr, caller);
  const updated = await grantService.markDisbursed(id, txHash);
  return ok({ grant: updated, txHash });
});
