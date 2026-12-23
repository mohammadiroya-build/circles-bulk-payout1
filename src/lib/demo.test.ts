import { describe, expect, it } from 'vitest';
import { createDemoGateway, sampleRows } from './demo';

describe('demo dry run', () => {
  it('gives exactly one sample row no route', () => {
    const unreachable = sampleRows().filter((row) => row.address.toLowerCase().endsWith('0'));
    expect(unreachable).toHaveLength(1);
  });

  it('returns a zero max flow only for the unreachable address', async () => {
    const gateway = createDemoGateway();
    const [unreachable] = sampleRows().filter((row) => row.address.toLowerCase().endsWith('0'));
    await expect(gateway.getMaxAmount(unreachable.address)).resolves.toBe(0n);
    const reachable = sampleRows().find((row) => !row.address.toLowerCase().endsWith('0'));
    await expect(gateway.getMaxAmount(reachable!.address)).resolves.toBeGreaterThan(0n);
  });

  it('keeps every other sample row payable', () => {
    const reachable = sampleRows().filter((row) => !row.address.toLowerCase().endsWith('0'));
    expect(reachable.length).toBe(sampleRows().length - 1);
  });
});
