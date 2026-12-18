import { useEffect, useState } from 'react';
import { ActionBar, Badge, Logo, Stepper, shortAddress } from './components/ui';
import ConnectStep from './steps/ConnectStep';
import RecipientsStep from './steps/RecipientsStep';
import ReviewStep from './steps/ReviewStep';
import SendStep from './steps/SendStep';
import { useTheme } from './hooks/useTheme';
import { read, remove, write } from './lib/storage';
import type { Gateway } from './lib/types';
import type { Row } from './lib/validate';

const STEPS = ['Connect', 'Add recipients', 'Review', 'Send'];

export default function App() {
  const [step, setStep] = useState(0);
  const [gateway, setGateway] = useState<Gateway | null>(null);
  const [rows, setRows] = useState<Row[]>(() => read<Row[]>('draft', []));
  const [dryRun, setDryRun] = useState(true);
  const [theme, toggleTheme] = useTheme();

  useEffect(() => {
    write('draft', rows);
  }, [rows]);

  const disconnect = () => {
    setGateway(null);
    setStep(0);
  };

  const startOver = () => {
    remove('draft');
    setRows([]);
    setStep(1);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <Logo />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold leading-tight">Circles Bulk Payout</h1>
            <p className="truncate text-xs text-slate-500">Pay a whole list in CRC, one review at a time</p>
          </div>
          {gateway && (
            <div className="hidden items-center gap-2 sm:flex">
              <Badge tone={gateway.kind === 'demo' ? 'warn' : 'good'}>{gateway.kind === 'demo' ? 'Demo' : 'Gnosis'}</Badge>
              <span className="font-mono text-xs text-slate-500">{shortAddress(gateway.address)}</span>
            </div>
          )}
          <button className="btn-ghost px-3" onClick={toggleTheme} aria-label="Switch between light and dark mode">
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          {gateway && (
            <button className="btn-ghost px-3" onClick={disconnect}>
              Disconnect
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <Stepper steps={STEPS} current={step} />
        <div className="mt-6">
          {step === 0 && (
            <ConnectStep
              onReady={(g) => {
                setGateway(g);
                setStep(1);
              }}
            />
          )}
          {step === 1 && gateway && <RecipientsStep gateway={gateway} rows={rows} setRows={setRows} onNext={() => setStep(2)} />}
          {step === 2 && gateway && (
            <ReviewStep gateway={gateway} rows={rows} setRows={setRows} dryRun={dryRun} setDryRun={setDryRun} onBack={() => setStep(1)} onNext={() => setStep(3)} />
          )}
          {step === 3 && gateway && <SendStep gateway={gateway} rows={rows} onBack={() => setStep(2)} onNewBatch={startOver} />}
          {step > 0 && !gateway && (
            <ActionBar>
              <button className="btn-primary" onClick={() => setStep(0)}>
                Connect wallet
              </button>
            </ActionBar>
          )}
        </div>
      </main>

      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-500 dark:border-slate-800">
        <span className="inline-flex items-center gap-2">
          <Logo size={18} /> Open source under the MIT license. Never share your seed phrase with anyone.
        </span>
      </footer>
    </div>
  );
}
