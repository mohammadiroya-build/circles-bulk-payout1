import { describe, expect, it } from 'vitest';
import { parseCsv } from './csv';

const A = '0x1111111111111111111111111111111111111111';
const B = '0x2222222222222222222222222222222222222222';

describe('parseCsv', () => {
  it('reads a file with a header', () => {
    const rows = parseCsv(`address,amount,note\n${A},10,hello\n${B},2.5,`);
    expect(rows).toEqual([
      { address: A, amount: '10', note: 'hello' },
      { address: B, amount: '2.5', note: '' },
    ]);
  });
  it('works without a header', () => {
    expect(parseCsv(`${A},4`)).toEqual([{ address: A, amount: '4', note: '' }]);
  });
  it('handles a byte order mark and windows line endings', () => {
    const rows = parseCsv(`\uFEFFaddress,amount\r\n${A},1\r\n`);
    expect(rows).toHaveLength(1);
    expect(rows[0].address).toBe(A);
  });
  it('detects semicolons and tabs', () => {
    expect(parseCsv(`${A};7`)[0].amount).toBe('7');
    expect(parseCsv(`${A}\t8`)[0].amount).toBe('8');
  });
  it('keeps commas inside quoted notes', () => {
    const rows = parseCsv(`address,amount,note\n${A},1,"thanks, friend"`);
    expect(rows[0].note).toBe('thanks, friend');
  });
  it('skips empty lines and follows header order', () => {
    const rows = parseCsv(`amount,address\n\n3,${A}\n`);
    expect(rows).toEqual([{ address: A, amount: '3', note: '' }]);
  });
  it('returns nothing for empty input', () => {
    expect(parseCsv('  \n ')).toEqual([]);
  });
});
