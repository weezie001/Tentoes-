import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const port = Number(process.env.TENTOES_REVIEW_PORT ?? 3090);
const dbPort = Number(process.env.TENTOES_REVIEW_DB_PORT ?? 55448);
const base = 'http://127.0.0.1:' + port;
const testIds = [];
const tryOnJobIds = [];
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
for (const path of ['/shop','/shop/dove-graphic-tee','/journal','/journal/the-red-line','/about','/contact','/privacy','/shipping','/bag','/checkout','/admin/login']) {
  await get(path);
}
await get('/robots.txt');
const sitemapXml = await (await get('/sitemap.xml')).text();
assert.match(sitemapXml, /\/shop\/dove-graphic-tee/);
await get('/try-on', 307);
await get('/try-on?piece=dove-graphic-tee', 307);
await get('/admin', 307);
await get('/api/admin/orders/export', 401);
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

  // Verify embedded Try-On display on selected product page & async job + cache + bag conversion pipeline
  const productHtml = await (await get('/shop/dove-graphic-tee')).text();
  assert.match(productHtml, /AI Try-On/);
  assert.match(productHtml, /product-tryon-dock/);

  const missingConsent = new FormData();
  missingConsent.set('productSlug', 'dove-graphic-tee');
  missingConsent.set('useSample', '1');
  const noConsentRes = await fetch(base + '/api/try-on/jobs', { method: 'POST', headers: { origin: base }, body: missingConsent });
  assert.equal(noConsentRes.status, 400);

  const badOriginRes = await fetch(base + '/api/try-on/jobs', { method: 'POST', headers: { origin: 'https://example.com' }, body: missingConsent });
  assert.equal(badOriginRes.status, 403);

  const validTryOn = new FormData();
  validTryOn.set('productSlug', 'dove-graphic-tee');
  validTryOn.set('colour', 'Black');
  validTryOn.set('size', 'M');
  validTryOn.set('heightCm', '176');
  validTryOn.set('build', 'regular');
  validTryOn.set('useSample', '1');
  validTryOn.set('consent', '1');
  const createdRes = await fetch(base + '/api/try-on/jobs', { method: 'POST', headers: { origin: base }, body: validTryOn });
  assert.equal(createdRes.status, 201);
  const createdBody = await createdRes.json();
  assert.equal(createdBody.job.status, 'ready');
  assert.equal(createdBody.job.productSlug, 'dove-graphic-tee');
  assert.equal(createdBody.job.size, 'M');
  tryOnJobIds.push(createdBody.job.id);

  const polledRes = await get('/api/try-on/jobs/' + createdBody.job.id);
  const polledBody = await polledRes.json();
  assert.equal(polledBody.job.id, createdBody.job.id);
  assert.equal(polledBody.job.status, 'ready');

  const cachedRes = await fetch(base + '/api/try-on/jobs', { method: 'POST', headers: { origin: base }, body: validTryOn });
  assert.equal(cachedRes.status, 201);
  const cachedBody = await cachedRes.json();
  assert.equal(cachedBody.job.cacheHit, true);
  tryOnJobIds.push(cachedBody.job.id);

  // Different size (XL) must bypass Size M cache and record Size XL
  const xlTryOn = new FormData();
  xlTryOn.set('productSlug', 'dove-graphic-tee');
  xlTryOn.set('colour', 'Black');
  xlTryOn.set('size', 'XL');
  xlTryOn.set('heightCm', '176');
  xlTryOn.set('build', 'regular');
  xlTryOn.set('useSample', '1');
  xlTryOn.set('consent', '1');
  const xlRes = await fetch(base + '/api/try-on/jobs', { method: 'POST', headers: { origin: base }, body: xlTryOn });
  assert.equal(xlRes.status, 201);
  const xlBody = await xlRes.json();
  assert.equal(xlBody.job.size, 'XL');
  assert.equal(xlBody.job.cacheHit, false);
  tryOnJobIds.push(xlBody.job.id);

  const convertRes = await fetch(base + '/api/try-on/jobs/' + createdBody.job.id, { method: 'POST', headers: { origin: base } });
  assert.equal(convertRes.status, 200);
  const convCheck = await client.query('SELECT converted_to_bag FROM try_on_jobs WHERE id = $1', [createdBody.job.id]);
  assert.equal(convCheck.rows[0].converted_to_bag, true);

  console.log('Passed: public routes and media, admin access protection, authoritative totals, sold-out checks, stock holds, idempotent paid order, one receipt job, failed payment, webhook signature rejection, and AI Try-On job/cache/conversion flow.');
} finally {
  if (tryOnJobIds.length) {
    await client.query('DELETE FROM try_on_jobs WHERE id = ANY($1::uuid[])', [tryOnJobIds]);
  }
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
