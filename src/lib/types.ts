export interface Gateway {
  kind: 'live' | 'demo';
  address: string;
  getBalance(): Promise<bigint>;
  getMaxAmount(to: string): Promise<bigint>;
  send(to: string, amount: bigint): Promise<string>;
}
