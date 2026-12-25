import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Client } from 'pg';
import { storefrontMode } from './catalogue';
import { db, rows, transaction } from './db';
import { initializePayment, verifyPayment, type Payment } from './paystack';
import { quoteLine, quoteTotals, type QuoteStock } from './quotes';
import { openReviewOrder, reviewOrder, reviewQuote } from './review-orders';
import { clientReview, hostedRehearsal, localDemo, origin, paymentMode, setting } from './runtime';
import type { CartEntry, DeliveryZone, QuoteLine } from './types';
import { email, entries, InputError, text, uuid } from './validation';

export type Order = {
  id: string;
  request_hash: string;
  reference: string;
  payment_mode: 'demo' | 'test' | 'live';
  payment_status: 'pending' | 'paid' | 'failed' | 'review' | 'refunded';
  fulfillment_status: 'unfulfilled' | 'processing' | 'dispatched' | 'delivered';
  payment_url: string | null;
  payment_note: string | null;
  refund_reason?: string | null;
  refunded_at?: Date | null;
  estimated_delivery: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zone: string;
  subtotal_kobo: number;
  delivery_kobo: number;
  total_kobo: number;
  reservation_until: Date;
  tracking: string | null;
  paid_at: Date | null;
  created_at: Date;
};
export type OrderLine = { variant_id: string; name: string; size: string; colour: string; quantity: number; price_kobo: number };
type CartRow = QuoteStock & { id: string };
export type Checkout = { id: string; items: CartEntry[]; zoneId: string; name: string; email: string; phone: string; address: string; city: string; total: number };

export function checkoutInput(raw: Record<string, unknown>): Checkout {
  const phone = text(raw?.phone, 'Phone', 25, 7);
  if (!/^[+0-9 ().-]+$/.test(phone) || phone.replace(/\D/g, '').length < 7) throw new InputError('Enter a valid phone number.');
  if (!Number.isSafeInteger(raw?.total) || Number(raw.total) < 1) throw new InputError('Review your order total.');
  return {
    id: uuid(raw.requestId, 'Checkout request'), zoneId: uuid(raw.zoneId, 'Delivery area'),
    items: entries(raw.items), name: text(raw.name, 'Name', 120), email: email(raw.email), phone,
    address: text(raw.address, 'Delivery address', 240, 5), city: text(raw.city, 'City or town', 100), total: Number(raw.total)
  };
}

function orderToken(id: string) {
  const secret = setting('SESSION_SECRET');
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be configured');
  return createHmac('sha256', secret).update('tentoes-order:' + id).digest('hex');
}

export function orderLink(id: string) {
  return '/orders/' + id + '?t=' + orderToken(id);
}

export function authorizedOrder(id: string, token: string | null | undefined) {
  if (!/^[\da-f-]{36}$/.test(id) || !token || !/^[\da-f]{64}$/.test(token)) return false;
  return timingSafeEqual(Buffer.from(orderToken(id), 'hex'), Buffer.from(token, 'hex'));
}

async function quoteLines(client: Client, items: CartEntry[], locked = false): Promise<QuoteLine[]> {
  if (!items.length) return [];
  const ids = items.map(item => item.variantId);
  // Acquire inventory locks in the same order across reservations and payment settlement.
  // A separate read gives PostgreSQL a fresh snapshot after waiting on another reservation.
  if (locked) await client.query(`
    SELECT v.id FROM variants v JOIN products p ON p.id = v.product_id
    WHERE v.id = ANY($1::uuid[]) ORDER BY v.id FOR UPDATE OF v, p`, [ids]);
  const { rows: variants } = await client.query<CartRow>(`
    SELECT v.id, v.size, v.colour, p.name, p.slug, p.image_url AS image, p.price_kobo AS price,
      GREATEST(0, v.stock - COALESCE((
        SELECT SUM(i.quantity) FROM order_items i JOIN orders o ON o.id = i.order_id
        WHERE i.variant_id = v.id AND o.payment_status = 'pending' AND o.reservation_until > now()
      ), 0))::integer AS available
    FROM variants v JOIN products p ON p.id = v.product_id
    WHERE v.id = ANY($1::uuid[]) AND v.active AND p.status = 'published' AND ($2::boolean OR NOT p.demo)`, [ids, localDemo()]);
  return items.map(item => quoteLine(item, variants.find(variant => variant.id === item.variantId)));
}

async function zone(client: Client, id: string | null, locked = false) {
  if (!id) return null;
  const result = await client.query<DeliveryZone>('SELECT id, name, fee_kobo, estimate FROM delivery_zones WHERE id = $1 AND active' + (locked ? ' FOR SHARE' : ''), [id]);
  if (!result.rows[0]) throw new InputError('That delivery area is unavailable.');
  return result.rows[0];
}

export async function quote(items: CartEntry[], zoneId: string | null) {
  if (clientReview()) {
    if (!hostedRehearsal()) throw new InputError('Sales open soon.', 409);
    return reviewQuote(items, zoneId);
  }
  return db(async client => {
    const lines = await quoteLines(client, items);
    const delivery = await zone(client, zoneId);
    const mode = await storefrontMode(client);
    return quoteTotals(lines, delivery, mode !== 'preview');
  });
}

export async function checkout(input: Checkout) {
  const { id } = input;
  if (clientReview()) {
    if (!hostedRehearsal()) throw new InputError('Sales open soon.', 409);
    const token = orderToken(id);
    const status = await openReviewOrder(input);
    return { orderId: id, url: status === 'paid' ? orderLink(id) : '/checkout/rehearsal/' + id + '?t=' + token };
  }
  const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const mode = paymentMode();
  if (!mode) throw new InputError('The store is currently in collection-preview mode.', 409);
  // Validate configuration before reserving stock.
  const base = origin();
  const token = orderToken(id);
  const order = await transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [id]);
    const existing = (await client.query<Order>('SELECT * FROM orders WHERE id = $1', [id])).rows[0];
    if (existing) {
      if (existing.request_hash !== requestHash) throw new InputError('This checkout session no longer matches your bag. Please start again.', 409);
      return existing;
    }
    if (await storefrontMode(client, true) === 'preview') throw new InputError('The store is currently in collection-preview mode.', 409);
    const lines = await quoteLines(client, input.items, true);
    const problem = lines.find(line => line.problem);
    if (problem) throw new InputError(problem.name + '. ' + problem.problem, 409);
    const delivery = (await zone(client, input.zoneId, true))!;
    const subtotal = lines.reduce((total, line) => total + line.price * line.quantity, 0);
    if (subtotal + delivery.fee_kobo !== input.total) throw new InputError('The price or delivery fee changed. Review your updated total.', 409);
    if (input.total > 1000000000) throw new InputError('This order exceeds the checkout limit.');
    const reference = 'TT-' + randomBytes(12).toString('hex');
    const result = await client.query<Order>(`
      INSERT INTO orders(id, request_hash, reference, payment_mode, estimated_delivery, name, email, phone, address, city, zone,
        subtotal_kobo, delivery_kobo, total_kobo, reservation_until)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,now() + interval '20 minutes')
      RETURNING *`, [id, requestHash, reference, mode, delivery.estimate, input.name, input.email, input.phone, input.address,
        input.city, delivery.name, subtotal, delivery.fee_kobo, input.total]);
    for (const line of lines) await client.query(`
      INSERT INTO order_items(order_id, variant_id, name, size, colour, quantity, price_kobo) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [id, line.variantId, line.name, line.size, line.colour, line.quantity, line.price]);
    return result.rows[0];
  });

  if (order.payment_status === 'paid' || order.payment_status === 'review') return { orderId: id, url: orderLink(id) };
  if (order.payment_status !== 'pending' || order.reservation_until.getTime() <= Date.now() || order.payment_mode !== mode) {
    throw new InputError('This checkout session has expired. Review your bag and start again.', 409);
  }
  if (mode === 'demo') return { orderId: id, url: '/checkout/rehearsal/' + id + '?t=' + token };
  if (order.payment_url) return { orderId: id, url: order.payment_url };

  return transaction(async client => {
    const [current] = (await client.query<Order>('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id])).rows;
    if (current.payment_status !== 'pending') return { orderId: id, url: orderLink(id) };
    if (current.payment_url) return { orderId: id, url: current.payment_url };
    const callback = base + '/checkout/return?order=' + id + '&t=' + token;
    const url = await initializePayment({ email: current.email, total: current.total_kobo, reference: current.reference, callback });
    await client.query('UPDATE orders SET payment_url = $1 WHERE id = $2', [url, id]);
    return { url };
  });
}

export async function getOrder(id: string) {
  return db(async client => {
    const order = (await client.query<Order>('SELECT * FROM orders WHERE id = $1', [id])).rows[0];
    if (!order) return null;
    const items = (await client.query<OrderLine>('SELECT variant_id, name, size, colour, quantity, price_kobo FROM order_items WHERE order_id = $1 ORDER BY name, size', [id])).rows;
    return { order, items };
  });
}

export async function getCustomerOrder(id: string) {
  if (clientReview()) return hostedRehearsal() ? reviewOrder(id) : null;
  return getOrder(id);
}

export async function settle(id: string, payment: Payment) {
  return transaction(async client => {
    const [order] = (await client.query<Order>('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id])).rows;
    if (!order || order.reference !== payment.reference || order.payment_mode !== payment.domain) return;
    if (order.payment_status === 'paid' || order.payment_status === 'review') return;
    if (payment.status !== 'success') {
      if (['failed','abandoned','reversed'].includes(payment.status)) {
        await client.query("UPDATE orders SET payment_status = 'failed', payment_note = $2 WHERE id = $1", [id, 'Payment ' + payment.status]);
      }
      return;
    }
    if (order.total_kobo !== payment.amount || payment.currency !== 'NGN') {
      await client.query("UPDATE orders SET payment_status = 'review', payment_note = 'Provider amount or currency does not match the order.' WHERE id = $1", [id]);
      return;
    }
    const { rows: inventory } = await client.query<{ id: string; stock: number; quantity: number }>(`
      SELECT v.id, v.stock, i.quantity FROM variants v JOIN order_items i ON i.variant_id = v.id
      WHERE i.order_id = $1 ORDER BY v.id FOR UPDATE OF v`, [id]);
    const held = (await client.query<{ variant_id: string; quantity: number }>(`
      SELECT i.variant_id, SUM(i.quantity)::integer AS quantity
      FROM order_items i JOIN orders o ON o.id = i.order_id
      WHERE i.variant_id = ANY($1::uuid[]) AND o.id <> $2 AND o.payment_status = 'pending' AND o.reservation_until > now()
      GROUP BY i.variant_id`, [inventory.map(item => item.id), id])).rows;
    if (!inventory.length || inventory.some(item => item.stock - (held.find(row => row.variant_id === item.id)?.quantity ?? 0) < item.quantity)) {
      await client.query("UPDATE orders SET payment_status = 'review', paid_at = now(), payment_note = 'Payment received after inventory became unavailable. Verify and arrange fulfillment or refund.' WHERE id = $1", [id]);
      return;
    }
    for (const item of inventory) await client.query('UPDATE variants SET stock = stock - $2 WHERE id = $1', [item.id, item.quantity]);
    await client.query("UPDATE orders SET payment_status = 'paid', paid_at = now(), payment_note = NULL WHERE id = $1", [id]);
    await client.query(`INSERT INTO email_outbox(id, kind, source_id)
      VALUES (gen_random_uuid(), 'receipt', $1) ON CONFLICT (kind, source_id) DO NOTHING`, [id]);
  });
}

export async function reconcile(reference: string, expectedId?: string) {
  if (!/^TT-[a-f\d]{24}$/.test(reference)) return;
  const [order] = await rows<Pick<Order, 'id' | 'payment_mode' | 'payment_status'>>(
    'SELECT id, payment_mode, payment_status FROM orders WHERE reference = $1', [reference]);
  if (!order || order.id !== (expectedId ?? order.id) || !['test','live'].includes(order.payment_mode) ||
      order.payment_mode !== paymentMode() || order.payment_status === 'paid' || order.payment_status === 'review') return;
  const payment = await verifyPayment(reference);
  if (payment) await settle(order.id, payment);
}
