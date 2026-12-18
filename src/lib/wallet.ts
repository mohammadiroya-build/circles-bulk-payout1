import { CHAIN_ID, EXPLORER, RPC_URL, WC_PROJECT_ID } from './config';

export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] | Record<string, unknown> }): Promise<unknown>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
  disconnect?(): Promise<void>;
}

export interface WalletInfo {
  id: string;
  name: string;
  icon?: string;
  provider: Eip1193Provider;
}

interface AnnounceDetail {
  info: { uuid: string; name: string; icon: string };
  provider: Eip1193Provider;
}

export function discoverWallets(onFound: (wallet: WalletInfo) => void): () => void {
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<AnnounceDetail>).detail;
    if (!detail?.info || !detail.provider) return;
    onFound({ id: detail.info.uuid, name: detail.info.name, icon: detail.info.icon, provider: detail.provider });
  };
  window.addEventListener('eip6963:announceProvider', handler);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  return () => window.removeEventListener('eip6963:announceProvider', handler);
}

export function injectedFallback(): WalletInfo | null {
  const eth = (window as unknown as { ethereum?: Eip1193Provider }).ethereum;
  return eth ? { id: 'injected', name: 'Browser wallet', provider: eth } : null;
}

export async function requestAccount(provider: Eip1193Provider): Promise<string> {
  const accounts = (await provider.request({ method: 'eth_requestAccounts' })) as string[];
  if (!accounts?.length) throw new Error('The wallet did not share an account.');
  return accounts[0];
}

export async function ensureGnosis(provider: Eip1193Provider): Promise<void> {
  const current = (await provider.request({ method: 'eth_chainId' })) as string;
  if (parseInt(current, 16) === CHAIN_ID) return;
  try {
    await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x64' }] });
  } catch (err) {
    const code = (err as { code?: number }).code;
    if (code !== 4902 && code !== -32603) throw err;
    await provider.request({
      method: 'wallet_addEthereumChain',
      params: [
        {
          chainId: '0x64',
          chainName: 'Gnosis',
          nativeCurrency: { name: 'xDAI', symbol: 'xDAI', decimals: 18 },
          rpcUrls: [RPC_URL],
          blockExplorerUrls: [EXPLORER],
        },
      ],
    });
  }
}

export async function connectWalletConnect(): Promise<Eip1193Provider> {
  const { EthereumProvider } = await import('@walletconnect/ethereum-provider');
  const provider = await EthereumProvider.init({
    projectId: WC_PROJECT_ID,
    chains: [CHAIN_ID],
    showQrModal: true,
    rpcMap: { [CHAIN_ID]: RPC_URL },
    metadata: {
      name: 'Circles Bulk Payout',
      description: 'Pay many people in CRC at once',
      url: window.location.origin,
      icons: [`${window.location.origin}/logo.svg`],
    },
  });
  await provider.connect();
  return provider as unknown as Eip1193Provider;
}
