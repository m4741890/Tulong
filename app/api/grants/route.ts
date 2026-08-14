import { z } from 'zod';
import { created, ok } from '@/server/lib/http';
import { compose } from '@/server/middleware/compose';
import { withAuth } from '@/server/middleware/withAuth';
import { withError } from '@/server/middleware/withError';
import { grantService } from '@/server/service/grant.service';
import { assertValidAddress } from '@/server/stellar';

export const runtime = 'nodejs';

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.coerce.date().optional(),
  status: z.enum(['pending', 'disbursed']).optional(),
});

export const GET = compose(withError)(async (req) => {
  const url = new URL(req.url);
  const query = listQuerySchema.parse(Object.fromEntries(url.searchParams));
  const result = await grantService.list(query);
  return ok(result);
});

const amountRe = /^\d+(\.\d{1,7})?$/;

const createSchema = z.object({
  title: z.string().trim().min(3, 'Give the grant a short title (min 3 chars).').max(80),
  purpose: z.string().trim().min(5, 'Describe what the grant funds (min 5 chars).').max(280),
  recipientLabel: z.string().trim().max(60).default(''),
  recipientPublicKey: z.string().trim().min(1, 'Recipient address is required.'),
  asset: z.enum(['XLM', 'USDC']),
  amount: z
    .string()
    .trim()
    .regex(amountRe, 'Amount must be a positive number (max 7 decimals).')
    .refine((v) => Number(v) > 0, 'Amount must be greater than zero.'),
});

export const POST = compose(
  withError,
  withAuth,
)(async (req, ctx) => {
  const body = await req.json();
  const input = createSchema.parse(body);
  assertValidAddress(input.recipientPublicKey);
  const grant = await grantService.create({
    funderPublicKey: ctx.publicKey as string,
    ...input,
  });
  return created({ grant });
});
