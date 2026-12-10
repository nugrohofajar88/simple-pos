import * as esc from '@/src/printer/escpos/commands';
import type { OrderItemModifierRow, OrderItemRow, OrderRow } from '@/src/db/queries/orders';

const PAPER_WIDTH = 32;

function formatDateTime(isoLike: string): string {
  const date = new Date(isoLike.replace(' ', 'T') + 'Z');
  return date.toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
}

function formatRupiah(value: number): string {
  return `Rp${value.toLocaleString('id-ID')}`;
}

export function buildReceipt(input: {
  order: OrderRow;
  items: (OrderItemRow & { modifiers: OrderItemModifierRow[] })[];
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  storeInstagram?: string;
}): string {
  const storeName = input.storeName ?? 'Nafcaff';
  let buffer = esc.init();

  buffer += esc.alignCenter() + esc.boldOn() + esc.line(storeName) + esc.boldOff();
  if (input.storeAddress) buffer += esc.line(input.storeAddress);
  if (input.storePhone) buffer += esc.line(`WA. ${input.storePhone}`);
  if (input.storeInstagram) buffer += esc.line(`IG. ${input.storeInstagram}`);
  buffer += esc.line(formatDateTime(input.order.createdAt));
  buffer += esc.alignLeft();
  buffer += esc.hr(PAPER_WIDTH);

  buffer += esc.line(`No: ${input.order.orderNumber}`);
  if (input.order.customerName) {
    buffer += esc.line(`Pelanggan: ${input.order.customerName}`);
  }
  buffer += esc.hr(PAPER_WIDTH);

  for (const item of input.items) {
    buffer += esc.line(item.productName);
    if (item.recipientName && item.recipientName !== (input.order.customerName ?? '')) {
      buffer += esc.line(`  untuk: ${item.recipientName}`);
    }
    if (item.modifiers.length > 0) {
      buffer += esc.line(`  ${item.modifiers.map((m) => m.modifierOptionName).join(', ')}`);
    }
    const unitPrice = item.unitPrice + item.modifiers.reduce((sum, m) => sum + m.priceDelta, 0);
    const itemTotal = unitPrice * item.qty;
    buffer += esc.twoColumn(`${item.qty}x ${formatRupiah(unitPrice)}`, formatRupiah(itemTotal), PAPER_WIDTH);
  }

  buffer += esc.hr(PAPER_WIDTH);
  buffer += esc.boldOn() + esc.twoColumn('Total :', formatRupiah(input.order.total), PAPER_WIDTH) + esc.boldOff();
  buffer += esc.line(`Bayar : ${input.order.paymentMethod}`);
  if (input.order.note) {
    buffer += esc.line(`Catatan: ${input.order.note}`);
  }

  buffer += esc.feed(1);
  buffer += esc.alignCenter() + esc.line('Terima kasih!');
  buffer += esc.feed(3);

  return buffer;
}
