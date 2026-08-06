import { clearSessionCookie, readSessionCookie } from '@/server/lib/cookies';
import { ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withError } from '@/server/middleware/withError';
import { authService } from '@/server/service/auth.service';

export const runtime = 'nodejs';

export const POST = compose(withError)(async (req) => {
  const sessionId = readSessionCookie(req);
  if (sessionId) await authService.destroySession(sessionId);
  const res = ok({ ok: true });
  clearSessionCookie(res);
  return res;
});
