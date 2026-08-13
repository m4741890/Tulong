import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { AppError } from '@/server/lib/http';
import type { HandlerContext } from '@/server/middleware/compose';
import { withRateLimit } from '@/server/middleware/withRateLimit';

function requestFromIp(ip: string): NextRequest {
  return new NextRequest('http://localhost/api/test', {
    headers: { 'x-forwarded-for': ip },
  });
}

describe('withRateLimit', () => {
  it('rejects requests once the bucket is empty', async () => {
    const handler = withRateLimit(async () => new Response('ok'));
    for (let i = 0; i < 10; i++) {
      await handler(requestFromIp('10.0.0.10'), {} as HandlerContext);
    }
    await expect(handler(requestFromIp('10.0.0.10'), {} as HandlerContext)).rejects.toThrow(
      AppError,
    );
  });

  it('tracks separate buckets per client ip', async () => {
    const handler = withRateLimit(async () => new Response('ok'));
    for (let i = 0; i < 10; i++) {
      await handler(requestFromIp('10.0.0.11'), {} as HandlerContext);
    }
    const res = await handler(requestFromIp('10.0.0.12'), {} as HandlerContext);
    expect(res.status).toBe(200);
  });
});