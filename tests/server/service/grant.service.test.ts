import { describe, expect, it } from 'vitest';
import { formatDisbursedTotal } from '@/server/service/grant.service';

describe('formatDisbursedTotal', () => {
  it('formats a numeric total trimmed of trailing zeros', () => {
    expect(formatDisbursedTotal('125.500000')).toBe('125.5');
  });

  it('drops the decimal point entirely for a whole number', () => {
    expect(formatDisbursedTotal('40.0000000')).toBe('40');
  });

  it('returns 0 for a null total', () => {
    expect(formatDisbursedTotal(null)).toBe('0');
  });

  it('keeps up to four decimal places', () => {
    expect(formatDisbursedTotal('12.123456')).toBe('12.1235');
  });
});