import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const port = Number(process.env.TENTOES_REVIEW_PORT ?? 3090);
const dbPort = Number(process.env.TENTOES_REVIEW_DB_PORT ?? 55448);
const base = 'http://127.0.0.1:' + port;
const testIds = [];
const variantId = 'fb429687-683b-4fc5-97ea-32cae1311012';
const zoneId = 'ab429687-683b-4fc5-97ea-32cae1311001';

async function get(path, status = 200) {
  const response = await fetch(base + path, { redirect: 'manual' });
  assert.equal(response.status, status, path + ': ' + response.status);
  return response;
}
async function post(path, data, status = 200, origin = base) {
  const response = await fetch(base + path, {
    method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(data)
  });
  const body = await response.json();
  assert.equal(response.status, status, path + ': ' + JSON.stringify(body));
  return body;
}
async function pay(url, outcome) {
  const parsed = new URL(url, base);
  const id = parsed.pathname.split('/').at(-1);
  const response = await fetch(base + '/api/checkout/rehearse/' + id, {
    method: 'POST', headers: { origin: base }, redirect: 'manual',
    body: new URLSearchParams({ t: parsed.searchParams.get('t'), outcome })
  });
  assert.equal(response.status, 303);
  const location = new URL(response.headers.get('location'));
  return location.pathname + location.search;
}
function requestId() {
  const id = randomUUID();
  testIds.push(id);
  return id;
}

const home = await (await get('/')).text();
assert.match(home, /Local store rehearsal/);
assert.match(home, /Project Worldwide/);
assert.equal((await (await get('/api/health')).json()).ready, true);
for (const path of ['/shop','/shop/dove-graphic-tee','/try-on','/journal','/journal/the-red-line','/about','/contact','/privacy','/shipping','/bag','/checkout','/admin/login']) {
  await get(path);
}
await get('/admin', 307);
await get('/shop/unknown-product', 404);
for (let i = 0; i < 10; i++) await get('/media/reel-piece-' + i + '.webp');

const client = new pg.Client({ connectionString: 'postgresql://postgres@127.0.0.1:' + dbPort + '/postgres?sslmode=disable' });
await client.connect();
try {
  const cart = { items: [{ variantId, quantity: 1 }], zoneId };
  const before = await post('/api/quote', cart);
  assert.equal(before.total, 3300000);
  assert(before.canCheckout);
  assert(before.lines[0].available >= 2);
  const details = {
    ...cart, total: before.total, name: 'Review Buyer', email: 'review@example.com', phone: '08000000000',
    address: '10 Sample Street', city: 'Lagos'
  };
  await post('/api/quote', cart, 403, 'https://example.com');
  const sold = await post('/api/quote', { items: [{ variantId: 'fb429687-683b-4fc5-97ea-32cae1311014', quantity: 1 }] });
  assert(!sold.canCheckout);
  assert.match(sold.lines[0].problem, /sold out/i);
  await post('/api/checkout', { ...details, requestId: requestId(), total: 1 }, 409);

  const id = requestId();
  const started = await post('/api/checkout', { ...details, requestId: id });
  assert.match(started.url, /^\/checkout\/rehearsal\//);
  const repeated = await post('/api/checkout', { ...details, requestId: id });
  assert.equal(repeated.url, started.url);
  const during = await post('/api/quote', cart);
  assert.equal(during.lines[0].available, before.lines[0].available - 1);
  const tooMany = { ...details, requestId: requestId(), items: [{ variantId, quantity: before.lines[0].available }], total: before.lines[0].available * 3000000 + 300000 };
  await post('/api/checkout', tooMany, 409);

  const receipt = await pay(started.url, 'success');
  assert.equal(await pay(started.url, 'success'), receipt);
  assert.match(await (await get(receipt)).text(), /Order confirmed/);
  await get(receipt.split('?')[0], 404);
  const receiptJobs = await client.query('SELECT COUNT(*)::integer AS count FROM email_outbox WHERE source_id = $1', [id]);
  assert.equal(receiptJobs.rows[0].count, 1);
  assert.equal((await post('/api/quote', cart)).lines[0].available, before.lines[0].available - 1);

  const unpaid = await post('/api/checkout', { ...details, requestId: requestId() });
  const failure = await pay(unpaid.url, 'failed');
  assert.match(await (await get(failure)).text(), /Payment unsuccessful/);
  assert.equal((await post('/api/quote', cart)).lines[0].available, before.lines[0].available - 1);
  const noSignature = await fetch(base + '/api/paystack/webhook', { method: 'POST', body: '{ "event": "charge.success" }' });
  assert.equal(noSignature.status, 401);

  console.log('Passed: public routes and media, admin access protection, authoritative totals, sold-out checks, stock holds, idempotent paid order, one receipt job, failed payment and webhook signature rejection.');
} finally {
  if (testIds.length) {
    await client.query('BEGIN');
    try {
      await client.query(`UPDATE variants v SET stock = v.stock + restored.quantity FROM (
        SELECT i.variant_id, SUM(i.quantity)::integer AS quantity FROM order_items i
        JOIN orders o ON o.id = i.order_id WHERE o.id = ANY($1::uuid[]) AND o.payment_mode = 'demo' AND o.payment_status = 'paid'
        GROUP BY i.variant_id
      ) restored WHERE v.id = restored.variant_id`, [testIds]);
      await client.query('DELETE FROM email_outbox WHERE source_id = ANY($1::uuid[])', [testIds]);
      await client.query('DELETE FROM order_items WHERE order_id = ANY($1::uuid[])', [testIds]);
      await client.query('DELETE FROM orders WHERE id = ANY($1::uuid[])', [testIds]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }
  await client.end();
}
