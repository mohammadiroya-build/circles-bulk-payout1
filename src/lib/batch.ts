import { friendlyError } from './errors';
import { sleep } from './pool';

export type RowStatus = 'pending' | 'signing' | 'success' | 'failed';

export interface BatchItem {
  id: string;
  address: string;
  amount: bigint;
  note?: string;
  status: RowStatus;
  hash?: string;
  error?: string;
}

export interface BatchControl {
  paused: boolean;
  cancelled: boolean;
}

export async function runBatch(
  items: BatchItem[],
  send: (item: BatchItem) => Promise<string>,
  control: BatchControl,
  onChange: (items: BatchItem[]) => void,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<BatchItem[]> {
  const list = items.map((item) => ({ ...item }));
  const publish = () => onChange(list.map((item) => ({ ...item })));

  for (const item of list) {
    if (item.status === 'success') continue;
    while (control.paused && !control.cancelled) await wait(200);
    if (control.cancelled) break;

    item.status = 'signing';
    item.error = undefined;
    publish();
    try {
      item.hash = await send({ ...item });
      item.status = 'success';
    } catch (err) {
      item.status = 'failed';
      item.error = friendlyError(err);
    }
    publish();
  }
  return list;
}
