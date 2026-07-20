import { ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withError } from '@/server/middleware/withError';
import { grantService } from '@/server/service/grant.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = compose(withError)(async () => {
  const entries = await grantService.ledger();
  return ok({ entries });
});
