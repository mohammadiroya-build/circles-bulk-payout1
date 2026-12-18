import { useEffect, useState } from 'react';
import { isAddress } from 'viem';
import { Notice } from '../components/ui';
import { createLiveGateway } from '../lib/circles';
import { WC_PROJECT_ID } from '../lib/config';
import { createDemoGateway } from '../lib/demo';
import { friendlyError } from '../lib/errors';
import { downloadText, recordToCsv } from '../lib/export';
import { read, type HistoryRecord } from '../lib/storage';
import type { Gateway } from '../lib/types';
import {
  connectWalletConnect,
  discoverWallets,
  ensureGnosis,
  injectedFallback,
  requestAccount,
  type Eip1193Provider,
  type WalletInfo,
} from '../lib/wallet';

interface Connected {
  provider: Eip1193Provider;
  account: string;
  name: string;
}

export default function ConnectStep({ onReady }: { onReady: (gateway: Gateway) => void }) {
  const [wallets, setWallets] = useState<WalletInfo[]>([]);
  const [connected, setConnected] = useState<Connected | null>(null);
  const [avatar, setAvatar] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const history = read<HistoryRecord[]>('history', []);

  useEffect(() => {
    return discoverWallets((wallet) => setWallets((prev) => (prev.some((w) => w.id === wallet.id) ? prev : [...prev, wallet])));
  }, []);

  useEffect(() => {
    const provider = connected?.provider;
    if (!provider?.on) return;
    const reset = () => {
      setConnected(null);
      setError('Your wallet changed accounts or networks. Connect again to continue.');
    };
    provider.on('accountsChanged', reset);
    provider.on('chainChanged', reset);
    return () => {
      provider.removeListener?.('accountsChanged', reset);
      provider.removeListener?.('chainChanged', reset);
    };
  }, [connected]);

  const list = wallets.length > 0 ? wallets : [injectedFallback()].filter((w): w is WalletInfo => w !== null);

  const connectInjected = async (wallet: WalletInfo) => {
    setError('');
    setBusy(wallet.id);
    try {
      const account = await requestAccount(wallet.provider);
      await ensureGnosis(wallet.provider);
      setConnected({ provider: wallet.provider, account, name: wallet.name });
      setAvatar(account);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy('');
    }
  };

  const connectMobile = async () => {
    setError('');
    setBusy('walletconnect');
    try {
      const provider = await connectWalletConnect();
      const account = await requestAccount(provider);
      await ensureGnosis(provider);
      setConnected({ provider, account, name: 'WalletConnect' });
      setAvatar(account);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy('');
    }
  };

  const openAccount = async () => {
    if (!connected) return;
    setError('');
    if (!isAddress(avatar.trim())) {
      setError("That address doesn't look right. Check it and try again.");
      return;
    }
    setBusy('avatar');
    try {
      const gateway = await createLiveGateway(connected.provider, connected.account, avatar.trim());
      await gateway.getBalance();
      onReady(gateway);
    } catch (err) {
      setError(`We couldn't open that Circles account. ${friendlyError(err)}`);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <section className="card space-y-4">
        <div>
          <h2 className="text-lg font-bold">Connect your wallet</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pick the wallet that controls your Circles account. We only ask it to sign payments you've reviewed. We never see your seed phrase.
          </p>
        </div>

        {!connected && (
          <div className="grid gap-3 sm:grid-cols-2">
            {list.map((wallet) => (
              <button key={wallet.id} className="btn-ghost justify-start" disabled={busy !== ''} onClick={() => connectInjected(wallet)}>
                {wallet.icon && <img src={wallet.icon} alt="" width={22} height={22} className="rounded" />}
                {busy === wallet.id ? 'Waiting for your wallet...' : wallet.name}
              </button>
            ))}
            <button className="btn-ghost justify-start" disabled={busy !== '' || !WC_PROJECT_ID} onClick={connectMobile}>
              {busy === 'walletconnect' ? 'Opening WalletConnect...' : 'Phone wallet (WalletConnect)'}
            </button>
          </div>
        )}

        {!connected && list.length === 0 && (
          <Notice>
            No browser wallet found. On a computer, install a wallet extension such as MetaMask or Rabby. On a phone, open this page inside your wallet app's browser
            {WC_PROJECT_ID ? ' or use the WalletConnect button.' : '.'}
          </Notice>
        )}
        {!connected && !WC_PROJECT_ID && (
          <p className="text-xs text-slate-500">WalletConnect is switched off because no project ID was set. Browser wallets still work.</p>
        )}

        {connected && (
          <div className="space-y-3">
            <Notice tone="good">Connected with {connected.name} on Gnosis.</Notice>
            <label className="block text-sm font-medium" htmlFor="avatar">
              Your Circles address
            </label>
            <input id="avatar" className="input font-mono" value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="0x..." spellCheck={false} />
            <p className="text-xs text-slate-500">
              Use the address of the Circles account that holds the CRC. If it is a Safe, the connected wallet must be one of its owners.
            </p>
            <div className="flex flex-wrap gap-3">
              <button className="btn-primary" disabled={busy !== ''} onClick={openAccount}>
                {busy === 'avatar' ? 'Opening your account...' : 'Continue'}
              </button>
              <button className="btn-ghost" onClick={() => setConnected(null)}>
                Use another wallet
              </button>
            </div>
          </div>
        )}

        {error && <Notice tone="bad">{error}</Notice>}
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Just looking around?</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">Try the whole flow with sample data. Nothing touches the blockchain.</p>
        </div>
        <button className="btn-ghost" onClick={() => onReady(createDemoGateway())}>
          Open demo
        </button>
      </section>

      {history.length > 0 && (
        <section className="card space-y-3">
          <h3 className="font-semibold">Past batches on this device</h3>
          <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
            {history.slice(0, 8).map((record) => (
              <li key={record.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {new Date(record.createdAt).toLocaleString()} · {record.items.filter((i) => i.status === 'success').length}/{record.items.length} paid
                  {record.mode === 'demo' ? ' · demo' : ''}
                </span>
                <button className="btn-ghost min-h-[36px] px-3" onClick={() => downloadText(`bulk-payout-${record.id}.csv`, recordToCsv(record))}>
                  Download CSV
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
