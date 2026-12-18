export interface ParsedRow {
  address: string;
  amount: string;
  note: string;
}

export function detectDelimiter(line: string): string {
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch] += 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : ',';
}

export function splitLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else inQuotes = false;
      } else current += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delimiter) {
      out.push(current);
      current = '';
    } else current += ch;
  }
  out.push(current);
  return out.map((cell) => cell.trim());
}

const HEADER_WORDS = ['address', 'recipient', 'wallet', 'to', 'amount', 'value', 'crc', 'note', 'memo', 'message', 'reference'];

export function parseCsv(text: string): ParsedRow[] {
  const clean = text.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r\n|\n|\r/).filter((line) => line.trim() !== '');
  if (lines.length === 0) return [];

  const delimiter = detectDelimiter(lines[0]);
  const cells = lines.map((line) => splitLine(line, delimiter));
  const head = cells[0].map((cell) => cell.toLowerCase());
  const firstHasAddress = cells[0].some((cell) => /^0x[0-9a-f]{40}$/i.test(cell));
  const hasHeader = !firstHasAddress && head.some((cell) => HEADER_WORDS.includes(cell));

  let addressIdx = 0;
  let amountIdx = 1;
  let noteIdx = 2;
  if (hasHeader) {
    const find = (names: string[]) => head.findIndex((cell) => names.includes(cell));
    const a = find(['address', 'recipient', 'wallet', 'to']);
    const m = find(['amount', 'value', 'crc']);
    const n = find(['note', 'memo', 'message', 'reference']);
    if (a >= 0) addressIdx = a;
    if (m >= 0) amountIdx = m;
    noteIdx = n >= 0 ? n : 2;
  }

  return cells.slice(hasHeader ? 1 : 0).map((row) => ({
    address: row[addressIdx] ?? '',
    amount: row[amountIdx] ?? '',
    note: row[noteIdx] ?? '',
  }));
}

export const CSV_TEMPLATE = 'address,amount,note\n0x1111111111111111111111111111111111111111,10,March volunteer thanks\n0x2222222222222222222222222222222222222222,25.5,Event stipend\n';
