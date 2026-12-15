/**
 * Receipt lines for a POS sale.
 *
 * GET /pos/sales/:id returns each line as the snapshot taken at sale time
 * `{ name, quantity, unitPrice, total }`. The receipt used to read
 * `medication.name` and `price`, which that payload does not have, so every
 * line printed as "2 x Item 0 RWF". This reads the snapshot first and falls
 * back to the older shape so either payload prints correctly.
 */

export interface RawReceiptItem {
  id?: string;
  name?: string | null;
  quantity?: number | string | null;
  unitPrice?: number | string | null;
  price?: number | string | null;
  total?: number | string | null;
  medication?: { name?: string | null } | null;
}

export interface ReceiptLine {
  key: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

const toNumber = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export function receiptLines(items: RawReceiptItem[] | null | undefined): ReceiptLine[] {
  return (items ?? []).map((item, index) => {
    const quantity = Math.max(0, Math.trunc(toNumber(item.quantity)));
    const unitPrice = toNumber(item.unitPrice ?? item.price);
    const explicitTotal = item.total ?? null;
    return {
      key: item.id ?? String(index),
      name: (item.name || item.medication?.name || '').trim() || 'Unnamed item',
      quantity,
      unitPrice,
      lineTotal: explicitTotal !== null ? toNumber(explicitTotal) : unitPrice * quantity,
    };
  });
}
