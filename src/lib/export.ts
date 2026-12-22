import { exactAmount, formatAmount } from './amount';
import { txUrl } from './config';
import type { HistoryRecord } from './storage';

const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export function recordToCsv(record: HistoryRecord): string {
  const head = 'address,amount,status,tx_hash,explorer_link,note,error';
  const lines = record.items.map((item) =>
    [
      item.address,
      exactAmount(BigInt(item.amount)),
      item.status,
      item.hash ?? '',
      item.hash ? txUrl(item.hash) : '',
      item.note ?? '',
      item.error ?? '',
    ]
      .map(csvCell)
      .join(','),
  );
  return [head, ...lines].join('\n');
}

export function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob(['\uFEFF', content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function recordToPdf(record: HistoryRecord): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 40;
  let y = margin;

  const line = (text: string, size = 10, bold = false) => {
    if (y > 780) {
      doc.addPage();
      y = margin;
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.text(text, margin, y);
    y += size + 6;
  };

  const wrapped = (text: string, width: number, size = 8) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    for (const part of doc.splitTextToSize(text, width) as string[]) line(part, size);
  };

  const ok = record.items.filter((item) => item.status === 'success').length;
  line('Circles Bulk Payout - receipt', 16, true);
  line(`Date: ${new Date(record.createdAt).toLocaleString()}`);
  line(`Sender: ${record.sender}${record.mode === 'demo' ? ' (demo run)' : ''}`);
  line(`Payments: ${ok} of ${record.items.length} completed`);
  line(`Total requested: ${formatAmount(BigInt(record.total), 6)} CRC`);
  y += 8;
  line('Recipient / amount / status', 11, true);

  for (const item of record.items) {
    line(`${item.address}   ${formatAmount(BigInt(item.amount), 6)} CRC   ${item.status}`, 9);
    if (item.note) wrapped(`Note: ${item.note}`, 515);
    if (item.hash) line(`   tx ${item.hash}`, 8);
    if (item.error) line(`   ${item.error}`, 8);
  }
  doc.save(`bulk-payout-receipt-${record.id}.pdf`);
}
