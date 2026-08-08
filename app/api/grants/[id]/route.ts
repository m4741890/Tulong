import { ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withError } from '@/server/middleware/withError';
import { grantService } from '@/server/service/grant.service';
import { getAccountSnapshot } from '@/server/stellar';

export const runtime = 'nodejs';

export const GET = compose(withError)(async (_req, ctx) => {
  const params = (await ctx.params) as { id: string };
  const grant = await grantService.get(params.id);
  // Funder balance snapshot helps the UI render "Enable USDC" / fund hints.
  const funder = await getAccountSnapshot(grant.funderPublicKey);
  return ok({ grant, funder });
});
