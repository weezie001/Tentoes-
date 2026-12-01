import type { CartEntry, DeliveryZone, QuoteLine } from './types';

export type QuoteStock = Omit<QuoteLine, keyof CartEntry | 'problem'>;

export function quoteLine(item: CartEntry, stock?: QuoteStock): QuoteLine {
  if (!stock) {
    return { ...item, name: 'Unavailable item', slug: '', size: '', colour: '', image: '', price: 0, available: 0, problem: 'This item is no longer in the collection.' };
  }
  const problem = stock.available < item.quantity
    ? stock.available ? 'Only ' + stock.available + ' available.' : 'This option is sold out.'
    : undefined;
  return { ...item, ...stock, problem };
}

export function quoteTotals(lines: QuoteLine[], delivery: DeliveryZone | null, checkoutOpen: boolean) {
  const subtotal = lines.reduce((total, line) => total + line.price * line.quantity, 0);
  return {
    lines,
    subtotal,
    delivery,
    total: delivery ? subtotal + delivery.fee_kobo : null,
    canCheckout: checkoutOpen && lines.length > 0 && !lines.some(line => line.problem)
  };
}
