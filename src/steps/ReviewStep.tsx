import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionBar, Badge, Notice, Skeleton, shortAddress } from '../components/ui';
import { exactAmount, formatAmount, parseAmount } from '../lib/amount';
import { CHECK_CONCURRENCY } from '../lib/config';
import { friendlyError } from '../lib/errors';
import { pool, withRetry } from '../lib/pool';
import type { Gateway } from '../lib/types';
import { normalizeAddress, totalOf, type Row } from '../lib/validate';

interface Entry {
  loading: boolean;
  max?: bigint;
  error?: string;
}

type RouteState = 'checking' | 'ok' | 'short' | 'none' | 'error';

function routeState(row: Row, entry: Entry | undefined): RouteState {
  if (!entry || entry.loading) return 'checking';
  if (entry.error !== undefined || entry.max === undefined) return 'error';
  if (entry.max === 0n) return 'none';
  const amount = parseAmount(row.amount) ?? 0n;
  return entry.max < amount ? 'short' : 'ok';
}

interface Props {
  gateway: Gateway;
  rows: Row[];
  setRows: (rows: Row[]) => void;
  dryRun: boolean;
  setDryRun: (value: boolean) => void;
  onBack: () => void;
  onNext: () => void;
}

export default function ReviewStep({ gateway, rows, setRows, dryRun, setDryRun, onBack, onNext }: Props) {
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [balance, setBalance] = useState<bigint | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const cache = useRef(new Map<string, bigint>());

  const addresses = useMemo(() => [...new Set(rows.map((r) => normalizeAddress(r.address)).filter((a): a is string => a !== null))], [rows]);

  const runChecks = useCallback(
    async (force: boolean) => {
      if (force) cache.current.clear();
      const todo = addresses.filter((a) => !cache.current.has(a));
      if (todo.length === 0) {
        setEntries((prev) => {
          const next = { ...prev };
          for (const a of addresses) {
            const max = cache.current.get(a);
            if (max !== undefined) next[a] = { loading: false, max };
          }
          return next;
        });
        return;
      }
      setEntries((prev) => {
        const next = { ...prev };
        for (const a of todo) next[a] = { loading: true };
        return next;
      });
      await pool(todo, CHECK_CONCURRENCY, async (a) => {
        try {
          const max = await withRetry(() => gateway.getMaxAmount(a));
          cache.current.set(a, max);
          setEntries((prev) => ({ ...prev, [a]: { loading: false, max } }));
        } catch (err) {
          setEntries((prev) => ({ ...prev, [a]: { loading: false, error: friendlyError(err) } }));
        }
      });
    },
    [addresses, gateway],
  );

  useEffect(() => {
    void runChecks(false);
  }, [runChecks]);

  useEffect(() => {
    gateway
      .getBalance()
      .then(setBalance)
      .catch(() => setBalance(null));
  }, [gateway]);

  const states = rows.map((row) => {
    const addr = normalizeAddress(row.address);
    return { row, addr, state: routeState(row, addr ? entries[addr] : undefined) };
  });
  const checking = states.some((s) => s.state === 'checking');
  const flagged = states.filter((s) => s.state !== 'ok' && s.state !== 'checking');
  const total = totalOf(rows);
  const overBalance = balance !== null && total > balance;
  const clean = !checking && flagged.length === 0 && rows.length > 0;
  const canSend = clean && !overBalance && confirmed && !dryRun;

  const removeRow = (id: string) => setRows(rows.filter((r) => r.id !== id));
  const applyMax = (id: string, max: bigint) => setRows(rows.map((r) => (r.id === id ? { ...r, amount: exactAmount(max) } : r)));
  const removeUnreachable = () => {
    const bad = new Set(flagged.filter((s) => s.state === 'none').map((s) => s.row.id));
    setRows(rows.filter((r) => !bad.has(r.id)));
  };

  return (
    <div className="space-y-5">
      <section className="card space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Check everything before you send</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">We look up a payment route for each person, so you know who can actually be paid.</p>
          </div>
          <div className="text-right text-sm">
            <div className="text-slate-500">Total</div>
            <div className="text-xl font-bold">{formatAmount(total)} CRC</div>
            <div className="text-slate-500">
              {rows.length} {rows.length === 1 ? 'person' : 'people'}
            </div>
          </div>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
          <input type="checkbox" className="h-5 w-5 accent-teal-700" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} />
          <span>
            <span className="font-semibold">Dry run.</span> Check every route without sending anything.
          </span>
        </label>

        {overBalance && balance !== null && <Notice tone="bad">The total is higher than your balance of {formatAmount(balance)} CRC. Go back and lower some amounts.</Notice>}
        {checking && <Notice>Checking routes... {states.filter((s) => s.state === 'checking').length} left.</Notice>}
        {!checking && flagged.length > 0 && (
          <Notice tone="warn">
            {flagged.length} {flagged.length === 1 ? 'payment needs' : 'payments need'} attention. Fix or remove {flagged.length === 1 ? 'it' : 'them'} to continue.
          </Notice>
        )}
        {clean && !overBalance && dryRun && <Notice tone="good">Dry run passed. All {rows.length} payments have a route. Turn off the dry run when you're ready to send for real.</Notice>}
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Payments</h3>
          <div className="flex flex-wrap gap-2">
            {flagged.some((s) => s.state === 'none') && (
              <button className="btn-ghost min-h-[36px] px-3" onClick={removeUnreachable}>
                Remove unreachable
              </button>
            )}
            <button className="btn-ghost min-h-[36px] px-3" disabled={checking} onClick={() => void runChecks(true)}>
              Check again
            </button>
          </div>
        </div>
        <ul className="space-y-2">
          {states.map(({ row, addr, state }) => {
            const entry = addr ? entries[addr] : undefined;
            return (
              <li key={row.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-sm" title={row.address}>
                      <span className="md:hidden">{shortAddress(row.address)}</span>
                      <span className="hidden md:inline">{row.address}</span>
                    </div>
                    {row.note && <div className="text-xs text-slate-500">{row.note}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{formatAmount(parseAmount(row.amount) ?? 0n)} CRC</span>
                    {state === 'checking' && <Skeleton className="h-6 w-20" />}
                    {state === 'ok' && <Badge tone="good">Route found</Badge>}
                    {state === 'none' && <Badge tone="bad">No route</Badge>}
                    {state === 'short' && <Badge tone="warn">Too much</Badge>}
                    {state === 'error' && <Badge tone="bad">Check failed</Badge>}
                  </div>
                </div>
                {state === 'none' && <p className="mt-2 text-xs text-slate-500">We couldn't find a way to pay this person. They may not trust you yet, directly or through others.</p>}
                {state === 'short' && entry?.max !== undefined && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>Only {formatAmount(entry.max, 6)} CRC can reach this person right now.</span>
                    <button className="btn-ghost min-h-[36px] px-3" onClick={() => applyMax(row.id, entry.max as bigint)}>
                      Use {formatAmount(entry.max, 6)}
                    </button>
                  </div>
                )}
                {state === 'error' && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{entry?.error ?? 'The route check did not finish.'} Use "Check again" to retry.</p>}
                {(state === 'none' || state === 'short' || state === 'error') && (
                  <button className="btn-ghost mt-2 min-h-[36px] px-3" onClick={() => removeRow(row.id)}>
                    Remove this payment
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {!dryRun && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
          <input type="checkbox" className="mt-0.5 h-5 w-5 accent-teal-700" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>I've checked the recipients and amounts. I understand blockchain payments can't be undone.</span>
        </label>
      )}

      <ActionBar>
        <button className="btn-ghost" onClick={onBack}>
          Back
        </button>
        {dryRun ? (
          <button className="btn-primary" onClick={() => setDryRun(false)} disabled={!clean}>
            Switch to real payments
          </button>
        ) : (
          <button className="btn-primary" disabled={!canSend} onClick={onNext}>
            Send {rows.length} {rows.length === 1 ? 'payment' : 'payments'}
          </button>
        )}
      </ActionBar>
    </div>
  );
}
