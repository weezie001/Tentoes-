import 'server-only';
import { createHash } from 'node:crypto';
import type { Checkout, Order, OrderLine } from './orders';
import { quoteLine, quoteTotals, type QuoteStock } from './quotes';
import { activeReviewZones, publishedReviewProducts, reviewBucket, reviewStore } from './review-store';
import { fulfillmentSteps, type CartEntry, type DeliveryZone } from './types';
import { InputError } from './validation';

type ReviewOrder = {
  requestHash: string;
  reference: string;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  paidAt?: number;
  refundReason?: string | null;
  refundedAt?: number;
  fulfillment?: Order['fulfillment_status'];
  tracking?: string | null;
  expiresAt: number;
  delivery: DeliveryZone;
  total: number;
  items: OrderLine[];
};

const holdTime = 20 * 60 * 1000;

function orderKey(id: string) {
  return 'orders/' + id;
}

async function loadOrder(id: string) {
  const object = await reviewBucket().get(orderKey(id));
  return object ? { record: await object.json<ReviewOrder>(), etag: object.etag } : null;
}

export async function reviewQuote(items: CartEntry[], zoneId: string | null) {
  const store = await reviewStore();
  const stock = new Map<string, QuoteStock>(publishedReviewProducts(store).flatMap(product => product.variants.map(variant => [
    variant.id, {
      name: product.name, slug: product.slug, image: product.image_url, price: product.price_kobo,
      size: variant.size, colour: variant.colour, available: variant.available
    }
  ] as const)));
  const delivery = zoneId ? activeReviewZones(store).find(area => area.id === zoneId) : null;
  if (zoneId && !delivery) throw new InputError('That delivery area is unavailable.');
  return quoteTotals(items.map(item => quoteLine(item, stock.get(item.variantId))), delivery ?? null, store.checkoutOpen);
}

function existingStatus(order: ReviewOrder | undefined, requestHash: string) {
  if (!order || order.requestHash !== requestHash) {
    throw new InputError('This checkout session no longer matches your bag. Please start again.', 409);
  }
  if (order.status === 'paid') return 'paid';
  if (order.status !== 'pending' || order.expiresAt <= Date.now()) {
    throw new InputError('This checkout session has expired. Review your bag and start again.', 409);
  }
  return 'pending';
}

export async function openReviewOrder({ id, items, zoneId, total }: Checkout) {
  const requestHash = createHash('sha256').update(JSON.stringify({ items, zoneId, total })).digest('hex');
  const existing = await loadOrder(id);
  if (existing) return existingStatus(existing.record, requestHash);

  const quote = await reviewQuote(items, zoneId);
  const problem = quote.lines.find(line => line.problem);
  if (problem) throw new InputError(problem.name + '. ' + problem.problem, 409);
  if (!quote.canCheckout) throw new InputError('Checkout is currently closed.', 409);
  if (!quote.delivery || quote.total !== total) throw new InputError('The price or delivery fee changed. Review your updated total.', 409);
  if (total > 1000000000) throw new InputError('This order exceeds the checkout limit.');

  // The public rehearsal saves the sample order total and items, then discards form contact details.
  const record: ReviewOrder = {
    requestHash,
    reference: 'TT-REVIEW-' + id,
    status: 'pending',
    expiresAt: Date.now() + holdTime,
    delivery: quote.delivery,
    total,
    items: quote.lines.map(line => ({
      variant_id: line.variantId, name: line.name, size: line.size, colour: line.colour,
      quantity: line.quantity, price_kobo: line.price
    }))
  };
  const inserted = await reviewBucket().put(orderKey(id), JSON.stringify(record), {
    onlyIf: new Headers({ 'If-None-Match': '*' })
  });
  if (inserted) return 'pending';
  return existingStatus((await loadOrder(id))?.record, requestHash);
}

export async function reviewOrder(id: string) {
  const data = await loadOrder(id);
  if (!data) return null;
  const record = data.record;
  return {
    order: {
      id,
      reference: record.reference,
      payment_mode: 'demo' as const,
      payment_status: record.status,
      reservation_until: new Date(record.expiresAt),
      zone: record.delivery.name,
      estimated_delivery: record.delivery.estimate,
      delivery_kobo: record.delivery.fee_kobo,
      total_kobo: record.total,
      subtotal_kobo: record.total - record.delivery.fee_kobo,
      fulfillment_status: record.fulfillment ?? 'unfulfilled',
      tracking: record.tracking ?? null,
      refund_reason: record.refundReason ?? null,
      refunded_at: record.refundedAt ? new Date(record.refundedAt) : null,
      created_at: new Date(record.expiresAt - holdTime),
      paid_at: record.paidAt ? new Date(record.paidAt) : null
    },
    items: record.items
  };
}

export async function recentReviewOrders() {
  const objects: { key: string; uploaded: Date }[] = [];
  let cursor: string | undefined;
  do {
    const page = await reviewBucket().list({ prefix: 'orders/', cursor });
    objects.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  const recent = objects.sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime()).slice(0, 30);
  const orders = await Promise.all(recent.map(async object => (await reviewOrder(object.key.slice('orders/'.length)))?.order));
  return orders.filter(order => order !== undefined).sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
}

export async function completeReviewOrder(id: string, outcome: 'success' | 'failed') {
  const data = await loadOrder(id);
  if (!data) return false;
  if (data.record.status === 'pending' && data.record.expiresAt > Date.now()) {
    // The matching ETag lets only the first payment result update this rehearsal.
    await reviewBucket().put(orderKey(id), JSON.stringify({
      ...data.record,
      status: outcome === 'success' ? 'paid' : 'failed',
      paidAt: outcome === 'success' ? Date.now() : undefined
    }), { onlyIf: new Headers({ 'If-Match': '"' + data.etag + '"' }) });
  }
  return true;
}

export async function fulfillReviewOrder(id: string, status: Order['fulfillment_status'], tracking: string | null) {
  const data = await loadOrder(id);
  if (!data || data.record.status !== 'paid') throw new InputError('Only successful test orders can be fulfilled.');
  const current = fulfillmentSteps.indexOf(data.record.fulfillment ?? 'unfulfilled');
  const next = fulfillmentSteps.indexOf(status);
  if (next < current || next > current + 1) throw new InputError('Move through fulfillment one step at a time.');
  const onlyIf = new Headers({ 'If-Match': '"' + data.etag + '"' });
  if (!await reviewBucket().put(orderKey(id), JSON.stringify({ ...data.record, fulfillment: status, tracking }), { onlyIf })) {
    throw new InputError('The order changed. Check its status and try again.', 409);
  }
}

export async function cancelReviewOrder(id: string, reason: string) {
  const data = await loadOrder(id);
  if (!data) throw new InputError('Order not found.');
  if (data.record.status === 'refunded') throw new InputError('This order is already refunded/cancelled.');
  if (data.record.fulfillment === 'delivered') throw new InputError('Delivered orders cannot be cancelled here.');
  const onlyIf = new Headers({ 'If-Match': '"' + data.etag + '"' });
  if (!await reviewBucket().put(orderKey(id), JSON.stringify({
    ...data.record,
    status: 'refunded',
    refundReason: reason,
    refundedAt: Date.now()
  }), { onlyIf })) {
    throw new InputError('The order changed. Check its status and try again.', 409);
  }
}
