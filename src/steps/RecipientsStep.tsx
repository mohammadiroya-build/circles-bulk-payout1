import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ActionBar, Badge, Notice, Skeleton } from '../components/ui';
import { formatAmount } from '../lib/amount';
import { MAX_ROWS } from '../lib/config';
import { CSV_TEMPLATE, parseCsv } from '../lib/csv';
import { sampleRows } from '../lib/demo';
import { downloadText } from '../lib/export';
import { newId, emptyRow, hasDuplicates, hasErrors, mergeDuplicates, totalOf, validateRows, type Row } from '../lib/validate';
import { read, write, type Template } from '../lib/storage';
import type { Gateway } from '../lib/types';

interface Props {
  gateway: Gateway;
  rows: Row[];
  setRows: (rows: Row[]) => void;
  onNext: () => void;
}

export default function RecipientsStep({ gateway, rows, setRows, onNext }: Props) {
  const [balance, setBalance] = useState<bigint | null>(null);
  const [balanceError, setBalanceError] = useState(false);
  const [pasted, setPasted] = useState('');
  const [message, setMessage] = useState('');
  const [dragging, setDragging] = useState(false);
  const [templates, setTemplates] = useState<Template[]>(() => read<Template[]>('templates', []));
  const [templateName, setTemplateName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    gateway
      .getBalance()
      .then((b) => alive && setBalance(b))
      .catch(() => alive && setBalanceError(true));
    return () => {
      alive = false;
    };
  }, [gateway]);

  const issues = useMemo(() => validateRows(rows, gateway.address), [rows, gateway.address]);
  const total = useMemo(() => totalOf(rows), [rows]);
  const overBalance = balance !== null && total > balance;
  const tooMany = rows.length > MAX_ROWS;
  const canContinue = rows.length > 0 && !hasErrors(issues) && !overBalance && !tooMany;

  const addParsed = (text: string) => {
    const parsed = parseCsv(text);
    if (parsed.length === 0) {
      setMessage("We couldn't find any rows in that. Each line needs an address and an amount.");
      return;
    }
    const current = rows.filter((r) => r.address.trim() || r.amount.trim());
    setRows([...current, ...parsed.map((p) => ({ id: newId(), ...p }))]);
    setMessage(`Added ${parsed.length} ${parsed.length === 1 ? 'row' : 'rows'}.`);
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      setMessage('That file is too big. Keep it under 2 MB.');
      return;
    }
    addParsed(await file.text());
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void readFile(e.dataTransfer.files[0]);
  };

  const update = (id: string, patch: Partial<Row>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const saveTemplate = () => {
    const name = templateName.trim();
    if (!name || rows.length === 0) return;
    const next = [{ id: newId(), name, rows: rows.map(({ address, amount, note }) => ({ address, amount, note })) }, ...templates];
    setTemplates(next);
    write('templates', next);
    setTemplateName('');
    setMessage(`Saved "${name}".`);
  };

  const deleteTemplate = (id: string) => {
    const next = templates.filter((t) => t.id !== id);
    setTemplates(next);
    write('templates', next);
  };

  return (
    <div className="space-y-5">
      <section className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Who are you paying?</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Upload a CSV, paste rows from a spreadsheet, or type them in. Up to {MAX_ROWS} people per batch.</p>
          </div>
          <div className="text-right text-sm">
            <div className="text-slate-500">Your balance</div>
            {balance !== null ? <div className="font-semibold">{formatAmount(balance)} CRC</div> : balanceError ? <div className="text-amber-600">Couldn't load</div> : <Skeleton className="ml-auto h-5 w-24" />}
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-sm ${dragging ? 'border-brand bg-teal-50 dark:bg-teal-950' : 'border-slate-300 dark:border-slate-700'}`}
        >
          <p>Drop a CSV file here</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button className="btn-ghost" onClick={() => fileRef.current?.click()}>
              Choose file
            </button>
            <button className="btn-ghost" onClick={() => downloadText('recipients-template.csv', CSV_TEMPLATE)}>
              Get the template
            </button>
            {gateway.kind === 'demo' && (
              <button className="btn-ghost" onClick={() => setRows(sampleRows())}>
                Load sample data
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv" className="hidden" onChange={(e) => void readFile(e.target.files?.[0])} />
        </div>

        <div className="space-y-2">
          <label htmlFor="paste" className="text-sm font-medium">
            Or paste rows (address, amount, note)
          </label>
          <textarea id="paste" className="input min-h-[88px] py-2 font-mono" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={'0xabc...,10,Thanks\n0xdef...,5'} />
          <button
            className="btn-ghost"
            disabled={!pasted.trim()}
            onClick={() => {
              addParsed(pasted);
              setPasted('');
            }}
          >
            Add pasted rows
          </button>
        </div>
        {message && <Notice>{message}</Notice>}
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">
            Recipients <Badge>{rows.length}</Badge>
          </h3>
          <div className="flex flex-wrap gap-2">
            {hasDuplicates(rows) && (
              <button className="btn-ghost min-h-[36px] px-3" onClick={() => setRows(mergeDuplicates(rows))}>
                Merge duplicates
              </button>
            )}
            <button className="btn-ghost min-h-[36px] px-3" onClick={() => setRows([...rows, emptyRow()])}>
              Add a row
            </button>
            {rows.length > 0 && (
              <button className="btn-ghost min-h-[36px] px-3" onClick={() => setRows([])}>
                Clear all
              </button>
            )}
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500 dark:bg-slate-950">No one here yet. Upload a file or add a row to start.</p>
        ) : (
          <ul className="space-y-3">
            {rows.map((row, index) => {
              const rowIssues = issues[row.id] ?? [];
              return (
                <li key={row.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <div className="grid gap-2 md:grid-cols-[1fr_130px_1fr_auto] md:items-center">
                    <input aria-label={`Address for row ${index + 1}`} className="input font-mono" placeholder="0x..." value={row.address} onChange={(e) => update(row.id, { address: e.target.value })} spellCheck={false} />
                    <input aria-label={`Amount for row ${index + 1}`} className="input" placeholder="Amount" inputMode="decimal" value={row.amount} onChange={(e) => update(row.id, { amount: e.target.value })} />
                    <input aria-label={`Note for row ${index + 1}`} className="input" placeholder="Note (optional)" value={row.note} onChange={(e) => update(row.id, { note: e.target.value })} />
                    <button className="btn-ghost px-3" onClick={() => setRows(rows.filter((r) => r.id !== row.id))} aria-label={`Remove row ${index + 1}`}>
                      Remove
                    </button>
                  </div>
                  {rowIssues.map((issue) => (
                    <p key={issue.message} className={`mt-2 text-xs ${issue.level === 'error' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {issue.message}
                    </p>
                  ))}
                </li>
              );
            })}
          </ul>
        )}

        {tooMany && <Notice tone="bad">That's {rows.length} rows. Split the list into batches of {MAX_ROWS} or fewer.</Notice>}
        {overBalance && balance !== null && <Notice tone="bad">The total is {formatAmount(total)} CRC but your balance is {formatAmount(balance)} CRC. Lower some amounts to continue.</Notice>}
      </section>

      <section className="card space-y-3">
        <h3 className="font-semibold">Saved lists</h3>
        <div className="flex flex-wrap gap-2">
          <input className="input max-w-xs" placeholder="Name this list" value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
          <button className="btn-ghost" disabled={!templateName.trim() || rows.length === 0} onClick={saveTemplate}>
            Save current list
          </button>
        </div>
        {templates.length > 0 && (
          <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
            {templates.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {t.name} · {t.rows.length} {t.rows.length === 1 ? 'person' : 'people'}
                </span>
                <span className="flex gap-2">
                  <button className="btn-ghost min-h-[36px] px-3" onClick={() => setRows(t.rows.map((r) => ({ id: newId(), ...r })))}>
                    Load
                  </button>
                  <button className="btn-ghost min-h-[36px] px-3" onClick={() => deleteTemplate(t.id)}>
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ActionBar>
        <div className="text-sm">
          <div className="font-semibold">{formatAmount(total)} CRC total</div>
          <div className="text-slate-500">
            {rows.length} {rows.length === 1 ? 'payment' : 'payments'}
          </div>
        </div>
        <button className="btn-primary" disabled={!canContinue} onClick={onNext}>
          Review payments
        </button>
      </ActionBar>
    </div>
  );
}
