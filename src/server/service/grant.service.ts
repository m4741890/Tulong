import { and, count, countDistinct, desc, eq, lt, sql } from 'drizzle-orm';
import { env } from '@/server/config/env';
import { db } from '@/server/db/client';
import { grants, sessions } from '@/server/db/schema';
import { AppError } from '@/server/lib/http';
import type { AssetCode } from '@/server/stellar';

// Keys excluded from public stats (seed / internal demo wallets). Real wallets are counted.
const DEMO_EXCLUDE_KEYS = new Set(
  (env.STATS_EXCLUDE_KEYS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

export type CreateGrantInput = {
  funderPublicKey: string;
  title: string;
  purpose: string;
  recipientLabel: string;
  recipientPublicKey: string;
  asset: AssetCode;
  amount: string;
};

export const grantService = {
  async create(input: CreateGrantInput) {
    const [row] = await db
      .insert(grants)
      .values({
        funderPublicKey: input.funderPublicKey,
        title: input.title,
        purpose: input.purpose,
        recipientLabel: input.recipientLabel,
        recipientPublicKey: input.recipientPublicKey,
        asset: input.asset,
        amount: input.amount,
        status: 'pending',
        network: env.STELLAR_NETWORK,
      })
      .returning();
    return row;
  },

  async list(options: { limit?: number; cursor?: Date; status?: 'pending' | 'disbursed' } = {}) {
    const limit = options.limit ?? 60;
    const filters = [];
    if (options.cursor) filters.push(lt(grants.createdAt, options.cursor));
    if (options.status) filters.push(eq(grants.status, options.status));
    const where = filters.length ? and(...filters) : undefined;
    const baseQuery = db.select().from(grants).orderBy(desc(grants.createdAt));
    const rows = await (where ? baseQuery.where(where) : baseQuery).limit(limit + 1);
    const hasNext = rows.length > limit;
    const page = hasNext ? rows.slice(0, limit) : rows;
    const nextCursor = hasNext ? page[page.length - 1].createdAt : null;
    return { grants: page, nextCursor };
  },

  async get(id: string) {
    const [row] = await db.select().from(grants).where(eq(grants.id, id)).limit(1);
    if (!row) throw new AppError('NOT_FOUND', 'Grant not found.', 404);
    return row;
  },

  async markDisbursed(id: string, txHash: string) {
    const [row] = await db
      .update(grants)
      .set({ status: 'disbursed', txHash, disbursedAt: new Date() })
      .where(eq(grants.id, id))
      .returning();
    if (!row) throw new AppError('NOT_FOUND', 'Grant not found.', 404);
    return row;
  },

  async ledger(limit = 100) {
    const rows = await db
      .select()
      .from(grants)
      .where(eq(grants.status, 'disbursed'))
      .orderBy(desc(grants.disbursedAt))
      .limit(limit);
    return rows;
  },

  async stats() {
    const realSessionKeys = Array.from(DEMO_EXCLUDE_KEYS);
    const excludeSessionKeys = sql`${sessions.publicKey} NOT IN ${realSessionKeys}`;
    const excludeFunderKeys = sql`${grants.funderPublicKey} NOT IN ${realSessionKeys}`;

    const [sessionAgg] = await db
      .select({
        total: count(),
        uniqueWallets: countDistinct(sessions.publicKey),
      })
      .from(sessions)
      .where(DEMO_EXCLUDE_KEYS.size > 0 ? excludeSessionKeys : sql`true`);

    const [grantAgg] = await db
      .select({
        created: count(),
        disbursed: count(sql`CASE WHEN ${grants.status} = 'disbursed' THEN 1 END`),
        recipientsReached: countDistinct(grants.recipientPublicKey),
        xlmTotal: sql<string>`COALESCE(SUM(CASE WHEN ${grants.status} = 'disbursed' AND ${grants.asset} = 'XLM' THEN ${grants.amount}::numeric END), 0)`,
        usdcTotal: sql<string>`COALESCE(SUM(CASE WHEN ${grants.status} = 'disbursed' AND ${grants.asset} = 'USDC' THEN ${grants.amount}::numeric END), 0)`,
      })
      .from(grants)
      .where(DEMO_EXCLUDE_KEYS.size > 0 ? excludeFunderKeys : sql`true`);

    return {
      uniqueWallets: Number(sessionAgg?.uniqueWallets ?? 0),
      logins: Number(sessionAgg?.total ?? 0),
      grantsCreated: Number(grantAgg?.created ?? 0),
      grantsDisbursed: Number(grantAgg?.disbursed ?? 0),
      recipientsReached: Number(grantAgg?.recipientsReached ?? 0),
      disbursedXlm: formatDisbursedTotal(grantAgg?.xlmTotal ?? '0'),
      disbursedUsdc: formatDisbursedTotal(grantAgg?.usdcTotal ?? '0'),
    };
  },
};

export function formatDisbursedTotal(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '0';
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return '0';
  return numeric.toFixed(4).replace(/\.?0+$/, '');
}
