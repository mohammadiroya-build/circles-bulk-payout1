import { useEffect, useMemo, useRef, useState } from 'react';
import { ActionBar, Badge, Notice, shortAddress } from '../components/ui';
import { exactAmount, formatAmount, parseAmount } from '../lib/amount';
import { runBatch, type BatchControl, type BatchItem } from '../lib/batch';
import { CHECK_CONCURRENCY, txUrl } from '../lib/config';
import { friendlyError } from '../lib/errors';
import { downloadText, recordToCsv, recordToPdf } from '../lib/export';
import { pool, withRetry } from '../lib/pool';
import { routeLabel, routeState, type RouteEntry } from '../lib/routes';
import { read, write, type HistoryRecord } from '../lib/storage';
import type { Gateway } from '../lib/types';
import { newId, normalizeAddress, type Row } from '../lib/validate';

interface Props {
  gateway: Gateway;
  rows: Row[];
  onBack: () => void;
  onNewBatch: () => void;
}

type Phase = 'ready' | 'running' | 'done';

const label: Record<BatchItem['status'], string> = { pending: 'Waiting', signing: 'Sending', success: 'Paid', failed: 'Failed' };
const tone: Record<BatchItem['status'], 'neutral' | 'warn' | 'good' | 'bad'> = { pending: 'neutral', signing: 'warn', success: 'good', failed: 'bad' };

export default function SendStep({ gateway, rows, onBack, onNewBatch }: Props) {
  const [items, setItems] = useState<BatchItem[]>(() =>
    rows.map((r) => ({ id: r.id, address: normalizeAddress(r.address) ?? r.address, amount: parseAmount(r.amount) ?? 0n, note: r.note, status: 'pending' as const })),
  );
  const [phase, setPhase] = useState<Phase>('ready');
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');
  const [dryRun, setDryRun] = useState(true);
  const [checks, setChecks] = useState<Record<string, RouteEntry>>({});
  const control = useRef<BatchControl>({ paused: false, cancelled: false });
  const recordId = useRef(newId());
  const startedAt = useRef(new Date().toISOString());

  const counts = useMemo(() => {
    const ok = items.filter((i) => i.status === 'success').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    return { ok, failed, left: items.length - ok - failed };
  }, [items]);
  const total = useMemo(() => items.reduce((sum, i) => sum + i.amount, 0n), [items]);
  const progress = items.length ? Math.round(((counts.ok + counts.failed) / items.length) * 100) : 0;

  const showRoutes = dryRun && phase === 'ready';
  const checking = Object.values(checks).some((c) => c.loading);
  const states = items.map((item) => ({
    item,
    route: showRoutes
      ? routeState({ id: item.id, address: item.address, amount: exactAmount(item.amount), note: item.note ?? '' }, checks[item.address])
      : undefined,
  }));
  const checksDone = showRoutes && !checking && Object.keys(checks).length > 0;
  const failures = states.filter((s) => s.route !== undefined && s.route !== 'ok' && s.route !== 'checking');
  const noRoute = failures.filter((s) => s.route === 'none').length;

  const runChecks = async () => {
    const addresses = [...new Set(items.map((i) => i.address))];
    setChecks(Object.fromEntries(addresses.map((a): [string, RouteEntry] => [a, { loading: true }])));
    await pool(addresses, CHECK_CONCURRENCY, async (a) => {
      try {
        const max = await withRetry(() => gateway.getMaxAmount(a));
        setChecks((prev) => ({ ...prev, [a]: { loading: false, max } }));
      } catch (err) {
        setChecks((prev) => ({ ...prev, [a]: { loading: false, error: friendlyError(err) } }));
      }
    });
  };

  useEffect(() => {
    if (phase !== 'running') return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);

  const toRecord = (list: BatchItem[]): HistoryRecord => ({
    id: recordId.current,
    createdAt: startedAt.current,
    sender: gateway.address,
    mode: gateway.kind,
    total: list.reduce((sum, i) => sum + i.amount, 0n).toString(),
    items: list.map((i) => ({ address: i.address, amount: i.amount.toString(), status: i.status, hash: i.hash, error: i.error, note: i.note })),
  });

  const saveHistory = (list: BatchItem[]) => {
    const record = toRecord(list);
    const past = read<HistoryRecord[]>('history', []).filter((r) => r.id !== record.id);
    write('history', [record, ...past].slice(0, 30));
  };

  const start = async () => {
    setError('');
    const needed = items.filter((i) => i.status !== 'success').reduce((sum, i) => sum + i.amount, 0n);
    try {
      const balance = await gateway.getBalance();
      if (needed > balance) {
        setError(`Your balance is ${formatAmount(balance)} CRC, but this batch needs ${formatAmount(needed)} CRC. Nothing was sent.`);
        return;
      }
    } catch (err) {
      setError(`We couldn't read your balance, so nothing was sent. ${friendlyError(err)}`);
      return;
    }
    control.current = { paused: false, cancelled: false };
    setPaused(false);
    setPhase('running');
    const result = await runBatch(items, (item) => gateway.send(item.address, item.amount), control.current, setItems);
    setItems(result);
    saveHistory(result);
    setPhase('done');
  };

  const togglePause = () => {
    control.current.paused = !control.current.paused;
    setPaused(control.current.paused);
  };

  const cancel = () => {
    control.current.cancelled = true;
    control.current.paused = false;
    setPaused(false);
  };

  const record = toRecord(items);
  const finished = phase === 'done';
  const allPaid = counts.ok === items.length;

  return (
    <div className="space-y-5">
      <section className="card space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{finished ? 'Receipt' : phase === 'running' ? 'Sending payments' : 'Ready to send'}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {gateway.kind === 'demo'
                ? 'This is a demo run. Nothing touches the blockchain.'
                : 'Your wallet may ask you to approve each payment. Keep this tab open until it finishes.'}
            </p>
          </div>
          <div className="text-right text-sm">
            <div className="text-xl font-bold">{formatAmount(total)} CRC</div>
            <div className="text-slate-500">
              {counts.ok} paid · {counts.failed} failed · {counts.left} waiting
            </div>
          </div>
        </div>

        {(phase === 'running' || finished) && (
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-brand transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        )}

        {error && <Notice tone="bad">{error}</Notice>}
        {finished && allPaid && <Notice tone="good">All {items.length} payments went through. Save your receipt below.</Notice>}
        {finished && !allPaid && (
          <Notice tone="warn">
            {counts.ok} of {items.length} went through. {counts.failed + counts.left} still {counts.failed + counts.left === 1 ? 'needs' : 'need'} another try. Nothing is sent twice.
          </Notice>
        )}
      </section>

      <section className="card space-y-3">
        {phase === 'ready' && (
          <>
            <label className="flex cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-teal-700" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} />
              <span>Dry run (check routes, send nothing)</span>
            </label>
            {gateway.kind === 'demo' && <p className="text-xs text-slate-500">Demo data: route results are simulated.</p>}
            {checksDone && failures.length === 0 && <Notice tone="good">Dry run passed. Turn off Dry run to send.</Notice>}
            {checksDone && failures.length === noRoute && failures.length > 0 && (
              <Notice tone="warn">
                {failures.length} of {items.length} payments {failures.length === 1 ? 'has' : 'have'} no route.
              </Notice>
            )}
            {checksDone && failures.length > noRoute && (
              <Notice tone="warn">
                {failures.length} of {items.length} payments failed the route check.
              </Notice>
            )}
          </>
        )}
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {states.map(({ item, route }) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-mono">{shortAddress(item.address)}</div>
                {route === 'error' && checks[item.address]?.error && (
                  <div className="text-xs text-red-600 dark:text-red-400">{checks[item.address].error}</div>
                )}
                {item.error && <div className="text-xs text-red-600 dark:text-red-400">{item.error}</div>}
                {item.hash && (
                  <a className="text-xs text-brand underline" href={txUrl(item.hash)} target="_blank" rel="noreferrer">
                    View transaction
                  </a>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold">{formatAmount(item.amount)} CRC</span>
                {route ? (
                  <Badge tone={route === 'ok' ? 'good' : route === 'short' ? 'warn' : route === 'checking' ? 'neutral' : 'bad'}>{routeLabel[route]}</Badge>
                ) : (
                  <Badge tone={tone[item.status]}>{label[item.status]}</Badge>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <ActionBar>
        {phase === 'ready' && (
          <>
            <button className="btn-ghost" onClick={onBack}>
              Back
            </button>
            <button className="btn-primary" disabled={checking} onClick={() => void (dryRun ? runChecks() : start())}>
              {dryRun ? 'Run dry run' : 'Start sending'}
            </button>
          </>
        )}
        {phase === 'running' && (
          <>
            <button className="btn-ghost" onClick={cancel}>
              Stop
            </button>
            <button className="btn-primary" onClick={togglePause}>
              {paused ? 'Resume' : 'Pause'}
            </button>
          </>
        )}
        {finished && (
          <>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" onClick={() => downloadText(`bulk-payout-${record.id}.csv`, recordToCsv(record))}>
                Download CSV
              </button>
              <button className="btn-ghost" onClick={() => void recordToPdf(record)}>
                Download PDF
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {!allPaid && (
                <button className="btn-primary" onClick={() => void start()}>
                  Retry the rest
                </button>
              )}
              <button className={allPaid ? 'btn-primary' : 'btn-ghost'} onClick={onNewBatch}>
                Start a new batch
              </button>
            </div>
          </>
        )}
      </ActionBar>
    </div>
  );
}
