import 'server-only';
import { createHash } from 'node:crypto';
import type { Checkout, OrderLine } from './orders';
import { quoteLine, quoteTotals, type QuoteStock } from './quotes';
import reviewCatalogue from './review-catalogue.json';
import { runtime } from './runtime';
import type { CartEntry, DeliveryZone } from './types';
import { InputError } from './validation';

type ReviewOrder = {
  requestHash: string;
  reference: string;
  status: 'pending' | 'paid' | 'failed';
  expiresAt: number;
  delivery: DeliveryZone;
  total: number;
  items: OrderLine[];
};

const stock = new Map<string, QuoteStock>(reviewCatalogue.products.flatMap(product => product.variants.map(variant => [
  variant.id,
  {
    name: product.name, slug: product.slug, image: product.image_url, price: product.price_kobo,
    size: variant.size, colour: variant.colour, available: variant.available
  }
] as const)));

function orderStorage() {
  const bucket = runtime().env.REVIEW_ORDERS;
  if (!bucket) throw new Error('Review order storage is unavailable');
  return bucket;
}

function orderKey(id: string) {
  return 'orders/' + id;
}

async function loadOrder(id: string) {
  const object = await orderStorage().get(orderKey(id));
  return object ? { record: await object.json<ReviewOrder>(), etag: object.etag } : null;
}

export function reviewQuote(items: CartEntry[], zoneId: string | null) {
  const delivery = zoneId ? reviewCatalogue.deliveryZones.find(area => area.id === zoneId) : null;
  if (zoneId && !delivery) throw new InputError('That delivery area is unavailable.');
  return quoteTotals(items.map(item => quoteLine(item, stock.get(item.variantId))), delivery ?? null, true);
}

export async function openReviewOrder({ id, items, zoneId, total }: Checkout) {
  const quote = reviewQuote(items, zoneId);
  const problem = quote.lines.find(line => line.problem);
  if (problem) throw new InputError(problem.name + '. ' + problem.problem, 409);
  if (!quote.delivery || quote.total !== total) throw new InputError('The price or delivery fee changed. Review your updated total.', 409);
  if (total > 1000000000) throw new InputError('This order exceeds the checkout limit.');

  // The public rehearsal saves the sample order total and items, then discards form contact details.
  const requestHash = createHash('sha256').update(JSON.stringify({ items, zoneId, total })).digest('hex');
  const record: ReviewOrder = {
    requestHash,
    reference: 'TT-REVIEW-' + id,
    status: 'pending',
    expiresAt: Date.now() + 20 * 60 * 1000,
    delivery: quote.delivery,
    total,
    items: quote.lines.map(line => ({
      variant_id: line.variantId, name: line.name, size: line.size, colour: line.colour,
      quantity: line.quantity, price_kobo: line.price
    }))
  };
  const inserted = await orderStorage().put(orderKey(id), JSON.stringify(record), {
    onlyIf: new Headers({ 'If-None-Match': '*' })
  });
  if (inserted) return 'pending';

  const existing = (await loadOrder(id))?.record;
  if (!existing || existing.requestHash !== requestHash) {
    throw new InputError('This checkout session no longer matches your bag. Please start again.', 409);
  }
  if (existing.status === 'paid') return 'paid';
  if (existing.status !== 'pending' || existing.expiresAt <= Date.now()) {
    throw new InputError('This checkout session has expired. Review your bag and start again.', 409);
  }
  return 'pending';
}

export async function reviewReceipt(id: string) {
  const data = await loadOrder(id);
  if (!data) return null;
  const record = data.record;
  return {
    order: {
      reference: record.reference,
      payment_mode: 'demo' as const,
      payment_status: record.status,
      reservation_until: new Date(record.expiresAt),
      zone: record.delivery.name,
      delivery_kobo: record.delivery.fee_kobo,
      total_kobo: record.total,
      fulfillment_status: 'unfulfilled' as const,
      tracking: null
    },
    items: record.items
  };
}

export async function completeReviewOrder(id: string, outcome: 'success' | 'failed') {
  const data = await loadOrder(id);
  if (!data) return false;
  if (data.record.status === 'pending' && data.record.expiresAt > Date.now()) {
    // The matching ETag lets only the first payment result update this rehearsal.
    await orderStorage().put(orderKey(id), JSON.stringify({
      ...data.record,
      status: outcome === 'success' ? 'paid' : 'failed'
    }), { onlyIf: new Headers({ 'If-Match': '"' + data.etag + '"' }) });
  }
  return true;
}
