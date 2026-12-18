export const CHAIN_ID = 100;
export const RPC_URL = 'https://rpc.gnosischain.com';
export const EXPLORER = 'https://gnosisscan.io';
export const WC_PROJECT_ID = import.meta.env.VITE_REOWN_PROJECT_ID ?? '';
export const MAX_ROWS = 200;
export const CHECK_CONCURRENCY = 3;

export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
