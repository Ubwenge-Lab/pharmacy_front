'use client';

import { useTranslation } from 'react-i18next';
import { receiptLines, type RawReceiptItem } from '@/lib/posReceipt';
import { formatCurrency } from '@/lib/currency';

export interface SaleReceipt {
  id: string;
  saleNumber?: string;
  total?: number | string;
  subtotal?: number | string;
  discount?: number | string;
  paymentMethod?: string;
  amountReceived?: number | string;
  change?: number | string;
  patientName?: string | null;
  createdAt?: string;
  items?: RawReceiptItem[];
}

const money = (v: unknown) => formatCurrency(Number(v ?? 0));

const human = (value?: string) =>
  (value ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-2 ${strong ? 'font-semibold text-ink' : 'text-muted'}`}>
      <span>{label}</span>
      <span className="tabular-nums text-ink">{value}</span>
    </div>
  );
}

/**
 * The receipt body, shared by the counter till and the staff POS. It has the id `receipt-print`
 * that the print stylesheet in globals.css isolates, sized for 58 mm or 80 mm thermal paper.
 */
export default function ReceiptSlip({ receipt }: { receipt: SaleReceipt }) {
  const { t } = useTranslation();
  return (
    <div id="receipt-print" className="receipt-slip font-mono text-[13px] text-ink">
      <p className="receipt-title text-center font-display text-[16px]">E-Vuze Pharmacy</p>
      <p className="mt-0.5 text-center text-[12px] text-muted">
        {receipt.saleNumber ?? receipt.id.slice(-8)}
        {receipt.createdAt
          ? ` · ${new Date(receipt.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
          : ''}
      </p>

      <div className="receipt-rule mt-3 border-t border-dashed border-rule pt-2">
        {receiptLines(receipt.items).map((line) => (
          <div key={line.key} className="py-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 break-words text-ink">{line.name}</span>
              <span className="shrink-0 tabular-nums text-ink">{money(line.lineTotal)}</span>
            </div>
            <p className="text-[12px] tabular-nums text-muted">
              {line.quantity} × {money(line.unitPrice)}
            </p>
          </div>
        ))}
      </div>

      <div className="receipt-rule mt-2 border-t border-dashed border-rule pt-2">
        <Row label={t('counter.subtotal', 'Subtotal')} value={money(receipt.subtotal ?? receipt.total)} />
        {Number(receipt.discount ?? 0) > 0 && (
          <Row label={t('counter.discount', 'Discount')} value={`−${money(receipt.discount)}`} />
        )}
        <Row label={t('counter.total', 'Total')} value={money(receipt.total)} strong />
        <div className="mt-1">
          <Row label={human(receipt.paymentMethod) || t('counter.cash', 'Cash')} value={money(receipt.amountReceived)} />
          <Row label={t('counter.change', 'Change')} value={money(receipt.change)} />
        </div>
      </div>

      {receipt.patientName && <p className="mt-2 text-[12px] text-muted">{receipt.patientName}</p>}
      <p className="mt-3 text-center text-[12px] text-muted">{t('counter.thanks', 'Thank you.')}</p>
    </div>
  );
}
