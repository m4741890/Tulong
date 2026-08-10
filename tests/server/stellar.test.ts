import { Asset } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { AppError } from '@/server/lib/http';
import { assertValidAddress, resolveAsset } from '@/server/stellar';

describe('resolveAsset', () => {
  it('returns the native asset for XLM', () => {
    expect(resolveAsset('XLM').isNative()).toBe(true);
  });

  it('returns a USDC credit asset', () => {
    const a = resolveAsset('USDC');
    expect(a).toBeInstanceOf(Asset);
    expect(a.getCode()).toBe('USDC');
    expect(a.isNative()).toBe(false);
  });
});

describe('assertValidAddress', () => {
  it('accepts a valid ed25519 public key', () => {
    expect(() =>
      assertValidAddress('GBL5RJKF4QNJ4ZPLJZ7PS7K5A4J44VEZJRV2CRTFFDRVSY2N76AIIE47'),
    ).not.toThrow();
  });

  it('rejects an invalid address', () => {
    expect(() => assertValidAddress('not-a-key')).toThrow(AppError);
  });
});
