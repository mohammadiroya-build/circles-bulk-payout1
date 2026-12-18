import { formatUnits, getAddress, isAddress } from 'viem';
import { parseAmount } from './amount';

export interface Row {
  id: string;
  address: string;
  amount: string;
  note: string;
}

export interface Issue {
  level: 'error' | 'warning';
  message: string;
}

export type IssueMap = Record<string, Issue[]>;

export const newId = () => Math.random().toString(36).slice(2, 10);
export const emptyRow = (): Row => ({ id: newId(), address: '', amount: '', note: '' });

export function normalizeAddress(value: string): string | null {
  const v = value.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(v)) return null;
  return isAddress(v, { strict: false }) ? getAddress(v.toLowerCase()) : null;
}

export function validateRows(rows: Row[], self?: string): IssueMap {
  const issues: IssueMap = {};
  const add = (id: string, level: Issue['level'], message: string) => {
    (issues[id] ??= []).push({ level, message });
  };

  const seen = new Map<string, number>();
  for (const row of rows) {
    const addr = normalizeAddress(row.address);
    if (addr) seen.set(addr, (seen.get(addr) ?? 0) + 1);
  }

  for (const row of rows) {
    const addr = normalizeAddress(row.address);
    if (!row.address.trim()) add(row.id, 'error', 'Add an address.');
    else if (!addr) add(row.id, 'error', "That address doesn't look right. Check it and try again.");

    if (!row.amount.trim()) add(row.id, 'error', 'Add an amount.');
    else if (parseAmount(row.amount) === null) add(row.id, 'error', 'Use a number above zero with up to 18 decimals.');

    if (addr && (seen.get(addr) ?? 0) > 1) add(row.id, 'warning', 'This address appears more than once.');
    if (addr && self && addr.toLowerCase() === self.toLowerCase()) add(row.id, 'warning', "This is your own address. You'd be paying yourself.");
  }
  return issues;
}

export function hasErrors(issues: IssueMap): boolean {
  return Object.values(issues).some((list) => list.some((issue) => issue.level === 'error'));
}

export function hasDuplicates(rows: Row[]): boolean {
  const seen = new Set<string>();
  for (const row of rows) {
    const addr = normalizeAddress(row.address);
    if (!addr) continue;
    if (seen.has(addr)) return true;
    seen.add(addr);
  }
  return false;
}

export function totalOf(rows: Row[]): bigint {
  return rows.reduce((sum, row) => sum + (parseAmount(row.amount) ?? 0n), 0n);
}

export function mergeDuplicates(rows: Row[]): Row[] {
  const merged = new Map<string, { row: Row; sum: bigint; notes: string[] }>();
  const passthrough: Row[] = [];
  const order: (string | Row)[] = [];

  for (const row of rows) {
    const addr = normalizeAddress(row.address);
    const amount = parseAmount(row.amount);
    if (!addr || amount === null) {
      passthrough.push(row);
      order.push(row);
      continue;
    }
    const hit = merged.get(addr);
    if (hit) {
      hit.sum += amount;
      if (row.note && !hit.notes.includes(row.note)) hit.notes.push(row.note);
    } else {
      merged.set(addr, { row, sum: amount, notes: row.note ? [row.note] : [] });
      order.push(addr);
    }
  }

  return order.map((item) => {
    if (typeof item !== 'string') return item;
    const hit = merged.get(item)!;
    return { ...hit.row, address: item, amount: formatUnits(hit.sum, 18), note: hit.notes.join(' / ') };
  });
}
