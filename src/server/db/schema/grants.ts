import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * A grant is a single committed disbursement from a funder (the connected
 * wallet) to a recipient address. It starts as `pending` and becomes
 * `disbursed` once the on-chain payment confirms and a real tx hash exists.
 */
export const grants = pgTable('tulong_grants', {
  id: uuid('id').defaultRandom().primaryKey(),
  funderPublicKey: text('funder_public_key').notNull(),
  title: text('title').notNull(),
  purpose: text('purpose').notNull(),
  recipientLabel: text('recipient_label').notNull().default(''),
  recipientPublicKey: text('recipient_public_key').notNull(),
  asset: text('asset').notNull().default('XLM'), // 'XLM' | 'USDC'
  amount: text('amount').notNull(), // display units, e.g. "12.5"
  status: text('status').notNull().default('pending'), // 'pending' | 'disbursed'
  txHash: text('tx_hash'),
  network: text('network').notNull().default('testnet'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  disbursedAt: timestamp('disbursed_at', { withTimezone: true }),
});

export type Grant = typeof grants.$inferSelect;
export type NewGrant = typeof grants.$inferInsert;
