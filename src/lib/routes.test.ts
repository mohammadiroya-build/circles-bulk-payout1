import { describe, expect, it } from 'vitest';
import { routeLabel, routeState, type RouteEntry } from './routes';
import { emptyRow } from './validate';

const row = (amount: string) => ({ ...emptyRow(), amount });
const entry = (partial: Partial<RouteEntry>): RouteEntry => ({ loading: false, ...partial });

describe('routeState', () => {
  it('reports checking while a check is running or missing', () => {
    expect(routeState(row('10'), undefined)).toBe('checking');
    expect(routeState(row('10'), { loading: true })).toBe('checking');
  });

  it('reports check failed when the check errored or has no result', () => {
    expect(routeState(row('10'), entry({ error: 'The node did not answer.' }))).toBe('error');
    expect(routeState(row('10'), entry({}))).toBe('error');
  });

  it('reports no route when nothing can reach the recipient', () => {
    expect(routeState(row('10'), entry({ max: 0n }))).toBe('none');
  });

  it('reports too much when the amount exceeds the maximum flow', () => {
    expect(routeState(row('20'), entry({ max: 15n }))).toBe('short');
    expect(routeState(row('20'), entry({ max: 0n + 1n }))).toBe('short');
  });

  it('reports route found when the amount fits the maximum flow', () => {
    expect(routeState(row('5'), entry({ max: 5_000_000_000_000_000_000n }))).toBe('ok');
    expect(routeState(row('15'), entry({ max: 15_000_000_000_000_000_000n }))).toBe('ok');
  });});

describe('routeLabel', () => {
  it('has a plain label for every state', () => {
    expect(routeLabel.ok).toBe('Route found');
    expect(routeLabel.none).toBe('No route');
    expect(routeLabel.short).toBe('Too much');
    expect(routeLabel.error).toBe('Check failed');
    expect(routeLabel.checking).toBe('Checking');
  });
});
