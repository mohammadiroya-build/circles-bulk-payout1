const PREFIX = 'cbp:';

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage can be full or blocked */
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

export interface StoredItem {
  address: string;
  amount: string;
  status: string;
  hash?: string;
  error?: string;
  note?: string;
}

export interface HistoryRecord {
  id: string;
  createdAt: string;
  sender: string;
  mode: 'live' | 'demo';
  total: string;
  items: StoredItem[];
}

export interface Template {
  id: string;
  name: string;
  rows: { address: string; amount: string; note: string }[];
}
