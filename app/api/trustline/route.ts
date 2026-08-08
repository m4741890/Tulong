import { z } from 'zod';
import { ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withAuth } from '@/server/middleware/withAuth';
import { withError } from '@/server/middleware/withError';
import { buildEnableUsdcXdr, submitSignedXdr } from '@/server/stellar';

export const runtime = 'nodejs';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('build') }),
  z.object({ action: z.literal('submit'), signedXdr: z.string().min(1) }),
]);

export const POST = compose(
  withError,
  withAuth,
)(async (req, ctx) => {
  const funder = ctx.publicKey as string;
  const body = schema.parse(await req.json());

  if (body.action === 'build') {
    const xdr = await buildEnableUsdcXdr(funder);
    return ok({ xdr });
  }
  const txHash = await submitSignedXdr(body.signedXdr, funder);
  return ok({ txHash });
});
