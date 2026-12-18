import { Sdk } from '@aboutcircles/sdk';
import { circlesConfig } from '@aboutcircles/sdk-core';
import { SafeBrowserRunner } from '@aboutcircles/sdk-runner';
import type { ContractRunner } from '@aboutcircles/sdk-types';
import { createPublicClient, createWalletClient, custom, http, type Address } from 'viem';
import { gnosis } from 'viem/chains';
import { RPC_URL } from './config';
import type { Gateway } from './types';
import type { Eip1193Provider } from './wallet';

interface AvatarLike {
  address: string;
  balances: { getTotal(): Promise<unknown> };
  transfer: {
    getMaxAmount(to: string): Promise<unknown>;
    advanced(to: string, amount: bigint, options?: { useWrappedBalances?: boolean }): Promise<unknown>;
  };
}

function toBigInt(value: unknown): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.floor(value));
  if (typeof value === 'string' && value !== '') return BigInt(value);
  if (value && typeof value === 'object' && 'toString' in value) return BigInt(String(value));
  throw new Error('Unexpected value returned by the Circles SDK.');
}

function hashOf(receipt: unknown): string {
  if (typeof receipt === 'string') return receipt;
  const r = receipt as { transactionHash?: string; hash?: string } | undefined;
  return r?.transactionHash ?? r?.hash ?? '';
}

function createEoaRunner(provider: Eip1193Provider, account: string): ContractRunner {
  const publicClient = createPublicClient({ chain: gnosis, transport: http(RPC_URL) });
  const walletClient = createWalletClient({
    account: account as Address,
    chain: gnosis,
    transport: custom(provider as unknown as Parameters<typeof custom>[0]),
  });

  const runner = {
    publicClient,
    address: account as Address,
    async init() {},
    estimateGas: (tx: Record<string, unknown>) => publicClient.estimateGas({ account: account as Address, ...tx } as never),
    call: (tx: Record<string, unknown>) => publicClient.call({ account: (tx.from as Address) ?? (account as Address), ...tx } as never),
    resolveName: (name: string) => publicClient.getEnsAddress({ name }),
    async sendTransaction(txs: Record<string, unknown>[]) {
      let receipt: unknown;
      for (const tx of txs) {
        const hash = await walletClient.sendTransaction({ account: account as Address, ...tx } as never);
        receipt = await publicClient.waitForTransactionReceipt({ hash });
      }
      if (!receipt) throw new Error('No transaction was submitted.');
      return receipt;
    },
  };
  return runner as unknown as ContractRunner;
}

export async function createLiveGateway(provider: Eip1193Provider, account: string, avatarAddress: string): Promise<Gateway> {
  const isOwnAccount = account.toLowerCase() === avatarAddress.toLowerCase();
  const runner = isOwnAccount
    ? createEoaRunner(provider, account)
    : await SafeBrowserRunner.create(RPC_URL, provider as never, avatarAddress as Address, gnosis);

  const sdk = new Sdk(circlesConfig[100], runner as never);
  const avatar = (await sdk.getAvatar(avatarAddress as Address)) as unknown as AvatarLike;

  return {
    kind: 'live',
    address: avatarAddress,
    getBalance: async () => toBigInt(await avatar.balances.getTotal()),
    getMaxAmount: async (to) => toBigInt(await avatar.transfer.getMaxAmount(to)),
    send: async (to, amount) => hashOf(await avatar.transfer.advanced(to, amount, { useWrappedBalances: true })),
  };
}
