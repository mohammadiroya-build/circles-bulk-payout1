import { describe, expect, it } from 'vitest';
import { exactAmount, formatAmount, parseAmount } from './amount';

describe('parseAmount', () => {
  it('parses whole and decimal numbers', () => {
    expect(parseAmount('10')).toBe(10n * 10n ** 18n);
    expect(parseAmount('0.5')).toBe(5n * 10n ** 17n);
  });
  it('treats a single comma as a decimal mark', () => {
    expect(parseAmount('2,5')).toBe(25n * 10n ** 17n);
  });
  it('treats grouped commas as thousands separators', () => {
    expect(parseAmount('1,000')).toBe(1000n * 10n ** 18n);
    expect(parseAmount('1,250.50')).toBe(125050n * 10n ** 16n);
  });
  it('rejects zero, negatives, text and too many decimals', () => {
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('-3')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('1.1234567890123456789')).toBeNull();
  });
});

describe('formatAmount', () => {
  it('shortens long decimals and groups thousands', () => {
    expect(formatAmount(1234567n * 10n ** 15n)).toBe('1,234.567');
    expect(formatAmount(10n * 10n ** 18n)).toBe('10');
  });
  it('keeps the exact value when asked', () => {
    expect(exactAmount(5n * 10n ** 17n)).toBe('0.5');
  });
});
