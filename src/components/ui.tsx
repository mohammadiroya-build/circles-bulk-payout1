import type { ReactNode } from 'react';

const base = import.meta.env.BASE_URL;

export function Logo({ size = 36 }: { size?: number }) {
  return <img src={`${base}logo.svg`} width={size} height={size} alt="Circles Bulk Payout logo" className="rounded-xl bg-[#F3F8F7]" />;
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Progress">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                done ? 'bg-brand text-white' : active ? 'bg-brand-mint text-teal-950' : 'bg-slate-200 text-slate-500 dark:bg-slate-800'
              }`}
            >
              {done ? '\u2713' : i + 1}
            </span>
            <span className={`hidden text-sm sm:inline ${active ? 'font-semibold' : 'text-slate-500'}`}>{label}</span>
            {i < steps.length - 1 && <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />}
          </li>
        );
      })}
    </ol>
  );
}

export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
      {children}
    </div>
  );
}

type Tone = 'good' | 'warn' | 'bad' | 'neutral';
const tones: Record<Tone, string> = {
  good: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  warn: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  bad: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Notice({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  const border: Record<Tone, string> = {
    good: 'border-emerald-300 dark:border-emerald-800',
    warn: 'border-amber-300 dark:border-amber-800',
    bad: 'border-red-300 dark:border-red-800',
    neutral: 'border-slate-200 dark:border-slate-700',
  };
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`rounded-xl border p-3 text-sm ${border[tone]} ${tones[tone]}`}>
      {children}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800 ${className}`} />;
}

export const shortAddress = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}\u2026${a.slice(-4)}` : a);
