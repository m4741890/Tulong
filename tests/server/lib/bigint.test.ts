import { describe, expect, it } from 'vitest';
import {
  addMinor,
  formatMinor,
  isMinorString,
  minorFromString,
  subtractMinor,
} from '@/server/lib/bigint';

describe('formatMinor', () => {
  it('formats 1000000 as $1.000000', () => {
    const result = formatMinor('1000000', { symbol: '$', decimals: 6 });
    expect(result).toBe('$1.000000');
  });

  it('formats 150000000 as $150.000000', () => {
    const result = formatMinor('150000000', { symbol: '$', decimals: 6 });
    expect(result).toBe('$150.000000');
  });

  it('formats 0 as $0.000000', () => {
    const result = formatMinor('0', { symbol: '$', decimals: 6 });
    expect(result).toBe('$0.000000');
  });

  it('formats without symbol', () => {
    const result = formatMinor('1000000', { decimals: 6 });
    expect(result).toBe('1.000000');
  });
});

describe('minorFromString', () => {
  it('parses valid minor string', () => {
    expect(minorFromString('1000000')).toBe(1000000n);
  });

  it('throws on non-numeric string', () => {
    expect(() => minorFromString('abc')).toThrow();
  });

  it('throws on empty string', () => {
    expect(() => minorFromString('')).toThrow();
  });

  it('throws on negative', () => {
    expect(() => minorFromString('-100')).toThrow();
  });
});

describe('addMinor', () => {
  it('adds two minor amounts', () => {
    expect(addMinor('1000000', '2000000')).toBe('3000000');
  });

  it('adds zero', () => {
    expect(addMinor('5000000', '0')).toBe('5000000');
  });

  it('adds large amounts', () => {
    expect(addMinor('500000000', '300000000')).toBe('800000000');
  });
});

describe('subtractMinor', () => {
  it('subtracts minor amounts', () => {
    expect(subtractMinor('3000000', '1000000')).toBe('2000000');
  });

  it('throws on underflow', () => {
    expect(() => subtractMinor('1000000', '2000000')).toThrow();
  });
});

describe('isMinorString', () => {
  it('returns true for valid minor string', () => {
    expect(isMinorString('1000000')).toBe(true);
  });

  it('returns false for non-numeric', () => {
    expect(isMinorString('abc')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isMinorString('')).toBe(false);
  });

  it('returns false for decimal', () => {
    expect(isMinorString('1.5')).toBe(false);
  });
});
