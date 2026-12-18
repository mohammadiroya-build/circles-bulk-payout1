import { describe, expect, it } from 'vitest';
import { hasDuplicates, hasErrors, mergeDuplicates, normalizeAddress, totalOf, validateRows, type Row } from './validate';

const A = '0x1111111111111111111111111111111111111111';
const B = '0x2222222222222222222222222222222222222222';
const row = (id: string, address: string, amount: string, note = ''): Row => ({ id, address, amount, note });

describe('validateRows', () => {
  it('accepts good rows', () => {
    const issues = validateRows([row('1', A, '5'), row('2', B, '0.25')]);
    expect(hasErrors(issues)).toBe(false);
  });
  it('flags bad addresses and amounts per row', () => {
    const issues = validateRows([row('1', '0x123', '5'), row('2', B, '0'), row('3', '', '')]);
    expect(issues['1'][0].level).toBe('error');
    expect(issues['2'][0].level).toBe('error');
    expect(issues['3']).toHaveLength(2);
    expect(hasErrors(issues)).toBe(true);
  });
  it('warns about duplicates and self payments without blocking', () => {
    const issues = validateRows([row('1', A, '1'), row('2', A, '2')], B);
    expect(issues['1'][0].level).toBe('warning');
    expect(hasErrors(issues)).toBe(false);
    const own = validateRows([row('1', B, '1')], B);
    expect(own['1'][0].message).toMatch(/your own/);
  });
});

describe('totals and merging', () => {
  it('sums valid amounts only', () => {
    expect(totalOf([row('1', A, '1'), row('2', B, 'x'), row('3', B, '2.5')])).toBe(35n * 10n ** 17n);
  });
  it('merges duplicate addresses and joins notes', () => {
    const rows = [row('1', A, '1', 'a'), row('2', B, '2'), row('3', A.toUpperCase().replace('0X', '0x'), '3', 'b')];
    expect(hasDuplicates(rows)).toBe(true);
    const merged = mergeDuplicates(rows);
    expect(merged).toHaveLength(2);
    expect(merged[0].amount).toBe('4');
    expect(merged[0].note).toBe('a / b');
    expect(hasDuplicates(merged)).toBe(false);
  });
  it('normalizes addresses', () => {
    expect(normalizeAddress(A)).toBe(A);
    expect(normalizeAddress('nope')).toBeNull();
  });
});
