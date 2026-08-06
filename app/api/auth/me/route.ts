import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { sessions } from '@/server/db/schema';
import { readSessionCookie } from '@/server/lib/cookies';
import { ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withError } from '@/server/middleware/withError';

export const runtime = 'nodejs';

export const GET = compose(withError)(async (req) => {
  const sessionId = readSessionCookie(req);
  if (!sessionId) return ok({ publicKey: null });
  const [row] = await db.select().from(sessions).where(eq(sessions.id, sessionId)).limit(1);
  if (!row || row.expiresAt.getTime() < Date.now()) return ok({ publicKey: null });
  return ok({ publicKey: row.publicKey });
});
