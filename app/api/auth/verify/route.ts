import { z } from 'zod';
import { setSessionCookie } from '@/server/lib/cookies';
import { ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withError } from '@/server/middleware/withError';
import { withRateLimit } from '@/server/middleware/withRateLimit';
import { authService } from '@/server/service/auth.service';

export const runtime = 'nodejs';

const schema = z.object({
  publicKey: z.string().min(1),
  signedTxXdr: z.string().min(1),
});

export const POST = compose(
  withError,
  withRateLimit,
)(async (req) => {
  const body = await req.json();
  const { publicKey, signedTxXdr } = schema.parse(body);
  const { sessionId } = await authService.verifyAndCreateSession(publicKey, signedTxXdr);
  const res = ok({ publicKey });
  setSessionCookie(res, sessionId);
  return res;
});
