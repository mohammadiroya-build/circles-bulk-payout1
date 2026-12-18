import { sleep } from './pool';
import type { Gateway } from './types';
import { newId, type Row } from './validate';

const addr = (n: number) => `0x${n.toString(16).padStart(40, '0')}`;
const CRC = 10n ** 18n;

export function createDemoGateway(): Gateway {
  const failedOnce = new Set<string>();
  return {
    kind: 'demo',
    address: addr(0xabc),
    getBalance: async () => {
      await sleep(250);
      return 5000n * CRC;
    },
    getMaxAmount: async (to) => {
      await sleep(250);
      return to.toLowerCase().endsWith('0') ? 0n : 10_000n * CRC;
    },
    send: async (to) => {
      await sleep(700);
      const key = to.toLowerCase();
      if (key.endsWith('f') && !failedOnce.has(key)) {
        failedOnce.add(key);
        throw new Error('The demo wallet turned this one down on purpose. Retry it.');
      }
      return `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`;
    },
  };
}

export function sampleRows(): Row[] {
  const data: [number, string, string][] = [
    [1, '25', 'Workshop host'],
    [2, '10', 'Volunteer, morning shift'],
    [3, '10', 'Volunteer, evening shift'],
    [16, '5', 'No trust path (demo)'],
    [5, '40.5', 'Design help'],
    [15, '12', 'Fails once, then works (demo)'],
    [7, '8', ''],
    [8, '100', 'Venue deposit'],
  ];
  return data.map(([n, amount, note]) => ({ id: newId(), address: addr(n), amount, note }));
}
