import { formatUnits, parseUnits } from 'viem';

export function parseAmount(input: string): bigint | null {
  let value = input.trim().replace(/\s/g, '');
  if (!value) return null;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(value)) value = value.replace(/,/g, '');
  else if (/^\d+,\d+$/.test(value)) value = value.replace(',', '.');
  if (!/^\d+(\.\d{1,18})?$/.test(value)) return null;
  const parsed = parseUnits(value, 18);
  return parsed > 0n ? parsed : null;
}

export function formatAmount(value: bigint, digits = 4): string {
  const [whole, frac = ''] = formatUnits(value, 18).split('.');
  const cut = frac.slice(0, digits).replace(/0+$/, '');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return cut ? `${grouped}.${cut}` : grouped;
}

export function exactAmount(value: bigint): string {
  return formatUnits(value, 18);
}
