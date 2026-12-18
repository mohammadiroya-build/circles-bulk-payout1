export function friendlyError(err: unknown): string {
  const e = err as { code?: number | string; message?: string; shortMessage?: string; name?: string } | undefined;
  const text = `${e?.shortMessage ?? ''} ${e?.message ?? ''}`.toLowerCase();
  if (e?.code === 4001 || e?.code === 'ACTION_REJECTED' || text.includes('user rejected') || text.includes('user denied') || text.includes('rejected the request')) {
    return 'You closed the request in your wallet. Nothing was sent.';
  }
  if (text.includes('insufficient funds') || text.includes('gas required exceeds')) {
    return "Your wallet doesn't have enough xDAI to cover the network fee.";
  }
  if (text.includes('failed to fetch') || text.includes('network error') || text.includes('timeout')) {
    return 'The network is not answering right now. Wait a moment and try again.';
  }
  const message = e?.shortMessage ?? e?.message ?? 'Something went wrong.';
  return message.length > 220 ? `${message.slice(0, 217)}...` : message;
}

export function errorDetails(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}\n${err.stack ?? ''}`;
  try {
    return JSON.stringify(err, null, 2);
  } catch {
    return String(err);
  }
}
