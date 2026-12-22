import { parseAmount } from './amount';
import type { Row } from './validate';

export type RouteState = 'checking' | 'ok' | 'short' | 'none' | 'error';

export const routeLabel: Record<RouteState, string> = {
  checking: 'Checking',
  ok: 'Route found',
  short: 'Too much',
  none: 'No route',
  error: 'Check failed',
};

export interface RouteEntry {
  loading: boolean;
  max?: bigint;
  error?: string;
}

export function routeState(row: Row, entry: RouteEntry | undefined): RouteState {
  if (!entry || entry.loading) return 'checking';
  if (entry.error !== undefined || entry.max === undefined) return 'error';
  if (entry.max === 0n) return 'none';
  const amount = parseAmount(row.amount) ?? 0n;
  return entry.max < amount ? 'short' : 'ok';
}
