import { describe, expect, it } from 'vitest';
import { runBatch, type BatchControl, type BatchItem } from './batch';

const make = (n: number): BatchItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: String(i), address: `0x${i}`, amount: 1n, status: 'pending' as const }));
const noWait = async () => {};

describe('runBatch', () => {
  it('sends every row in order', async () => {
    const sent: string[] = [];
    const control: BatchControl = { paused: false, cancelled: false };
    const result = await runBatch(make(3), async (item) => { sent.push(item.id); return `hash-${item.id}`; }, control, () => {}, noWait);
    expect(sent).toEqual(['0', '1', '2']);
    expect(result.every((item) => item.status === 'success')).toBe(true);
    expect(result[1].hash).toBe('hash-1');
  });

  it('marks failures and keeps going', async () => {
    const control: BatchControl = { paused: false, cancelled: false };
    const result = await runBatch(make(3), async (item) => { if (item.id === '1') throw new Error('boom'); return 'ok'; }, control, () => {}, noWait);
    expect(result.map((item) => item.status)).toEqual(['success', 'failed', 'success']);
    expect(result[1].error).toBe('boom');
  });

  it('retries only the rows that did not succeed', async () => {
    const control: BatchControl = { paused: false, cancelled: false };
    const first = await runBatch(make(3), async (item) => { if (item.id === '2') throw new Error('later'); return 'ok'; }, control, () => {}, noWait);
    const sent: string[] = [];
    const second = await runBatch(first, async (item) => { sent.push(item.id); return 'ok2'; }, control, () => {}, noWait);
    expect(sent).toEqual(['2']);
    expect(second.every((item) => item.status === 'success')).toBe(true);
  });

  it('stops when cancelled and leaves the rest pending', async () => {
    const control: BatchControl = { paused: false, cancelled: false };
    const result = await runBatch(make(3), async (item) => { if (item.id === '0') control.cancelled = true; return 'ok'; }, control, () => {}, noWait);
    expect(result.map((item) => item.status)).toEqual(['success', 'pending', 'pending']);
  });

  it('waits while paused and resumes', async () => {
    const control: BatchControl = { paused: true, cancelled: false };
    let waits = 0;
    const result = await runBatch(make(1), async () => 'ok', control, () => {}, async () => { waits += 1; if (waits === 2) control.paused = false; });
    expect(waits).toBe(2);
    expect(result[0].status).toBe('success');
  });
});
