'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireStaff, signOut } from '@/lib/auth';
import { rows, transaction } from '@/lib/db';
import { archive } from '@/lib/editorial';
import { sendOutbox } from '@/lib/email';
import { storePhoto } from '@/lib/media';
import { type Order, reconcile } from '@/lib/orders';
import { fulfillReviewOrder } from '@/lib/review-orders';
import { editReviewStore, type ReviewProduct } from '@/lib/review-store';
import { clientReview, localDemo, origin, paymentMode } from '@/lib/runtime';
import { fulfillmentSteps, tryOnFits, tryOnSlots, type TryOnFit, type TryOnSlot } from '@/lib/types';
import { InputError, integer, text, uuid } from '@/lib/validation';

function toggle(form: FormData, key: string) {
  return form.get(key) === 'on';
}

async function productImage(form: FormData, current?: string) {
  const photo = form.get('photo');
  const choice = archive.find(view => view.image === form.get('archive'));
  const image = photo instanceof File && photo.size > 0 ? await storePhoto(photo) : choice?.image ?? current;
  if (!image) throw new InputError('Add a product photo or select a campaign image.');
  return image;
}

async function record(path: string, action: () => Promise<void>) {
  await requireStaff();
  let status = 'saved';
  try {
    await action();
    revalidatePath('/', 'layout');
  } catch (error) {
    status = error instanceof InputError ? error.message : 'Changes could not be saved. Check the fields and retry.';
  }
  redirect(path + '?result=' + encodeURIComponent(status));
}

export async function logout() {
  await requireStaff();
  await signOut();
  redirect('/admin/login');
}

export async function saveProduct(form: FormData) {
  const rawId = form.get('id');
  const id = rawId ? uuid(rawId, 'Product') : randomUUID();
  await record(rawId ? '/admin/products/' + id : '/admin/products', async () => {
    const slug = text(form.get('slug'), 'Slug', 90);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new InputError('Use lowercase letters, numbers and hyphens for the slug.');
    const name = text(form.get('name'), 'Name', 100);
    const description = text(form.get('description'), 'Description', 2400);
    const collection = text(form.get('collection'), 'Collection', 80);
    const price = integer(form.get('price'), 'Price in naira', 1, 1000000) * 100;
    const alt = text(form.get('alt'), 'Image description', 180);
    const status = toggle(form, 'published') ? 'published' : 'draft';
    const tryOnEnabled = toggle(form, 'try_on_enabled');
    const rawSlot = String(form.get('try_on_slot') ?? 'upper_body');
    const tryOnSlot: TryOnSlot = (tryOnSlots as readonly string[]).includes(rawSlot) ? (rawSlot as TryOnSlot) : 'upper_body';
    const rawFit = String(form.get('try_on_fit') ?? 'regular');
    const tryOnFit: TryOnFit = (tryOnFits as readonly string[]).includes(rawFit) ? (rawFit as TryOnFit) : 'regular';
    const tryOnPhoto = form.get('try_on_photo');
    const uploadedTryOnPhoto = tryOnPhoto instanceof File && tryOnPhoto.size > 0 ? await storePhoto(tryOnPhoto) : undefined;
    if (clientReview()) {
      await editReviewStore(async store => {
        const index = store.products.findIndex(product => product.id === id);
        const existing = store.products[index];
        if (rawId && !existing) throw new InputError('Product not found.');
        if (store.products.some(product => product.slug === slug && product.id !== id)) throw new InputError('This slug is already used.');
        const product: ReviewProduct = {
          id, slug, name, description, collection, status, price_kobo: price, image_alt: alt,
          image_url: await productImage(form, existing?.image_url),
          try_on_enabled: tryOnEnabled,
          try_on_slot: tryOnSlot,
          try_on_garment_url: uploadedTryOnPhoto ?? existing?.try_on_garment_url ?? null,
          try_on_fit: tryOnFit,
          variants: existing?.variants ?? []
        };
        if (existing) store.products[index] = product;
        else store.products.push(product);
      });
      return;
    }
    const existing = rawId ? (await rows<{ image_url: string; try_on_garment_url: string | null }>('SELECT image_url, try_on_garment_url FROM products WHERE id = $1', [id]))[0] : undefined;
    if (rawId && !existing) throw new InputError('Product not found.');
    const claimed = (await rows<{id: string}>('SELECT id FROM products WHERE slug = $1 AND id <> $2', [slug, id]))[0];
    if (claimed) throw new InputError('This slug is already used.');
    const image = await productImage(form, existing?.image_url);
    const tryOnGarmentUrl = uploadedTryOnPhoto ?? existing?.try_on_garment_url ?? null;
    await rows(`INSERT INTO products(id, slug, name, description, collection, price_kobo, image_url, image_alt, status, try_on_enabled, try_on_slot, try_on_garment_url, try_on_fit)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT(id) DO UPDATE SET
      slug = EXCLUDED.slug, name = EXCLUDED.name, description = EXCLUDED.description, collection = EXCLUDED.collection,
      price_kobo = EXCLUDED.price_kobo, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt,
      status = EXCLUDED.status, try_on_enabled = EXCLUDED.try_on_enabled, try_on_slot = EXCLUDED.try_on_slot,
      try_on_garment_url = EXCLUDED.try_on_garment_url, try_on_fit = EXCLUDED.try_on_fit, updated_at = now()`,
      [id, slug, name, description, collection, price, image, alt, status, tryOnEnabled, tryOnSlot, tryOnGarmentUrl, tryOnFit]);
  });
}

export async function saveVariant(form: FormData) {
  const product = uuid(form.get('product'), 'Product');
  await record('/admin/products/' + product, async () => {
    const rawId = form.get('id');
    const size = text(form.get('size'), 'Size', 24).toUpperCase();
    const colour = text(form.get('colour'), 'Colour', 40);
    const stock = integer(form.get('stock'), 'Stock', 0, 100000);
    const active = toggle(form, 'active');
    if (clientReview()) {
      const id = rawId ? uuid(rawId, 'Variant') : randomUUID();
      await editReviewStore(store => {
        const item = store.products.find(item => item.id === product);
        if (!item) throw new InputError('Product not found.');
        const index = item.variants.findIndex(option => option.id === id);
        if (rawId && index < 0) throw new InputError('Variant not found.');
        if (item.variants.some(option => option.id !== id && option.size === size && option.colour.toLowerCase() === colour.toLowerCase())) {
          throw new InputError('That size and colour already exists.');
        }
        const variant = { id, size, colour, available: stock, active };
        if (index < 0) item.variants.push(variant);
        else item.variants[index] = variant;
      });
      return;
    }
    await transaction(async client => {
      const duplicate = (await client.query(`
        SELECT id FROM variants WHERE product_id = $1 AND LOWER(size) = LOWER($2) AND LOWER(colour) = LOWER($3)
        AND ($4::uuid IS NULL OR id <> $4)`, [product, size, colour, rawId || null])).rows[0];
      if (duplicate) throw new InputError('That size and colour already exists.');
      if (!rawId) {
        await client.query('INSERT INTO variants(id, product_id, size, colour, stock, active) VALUES ($1,$2,$3,$4,$5,$6)', [randomUUID(), product, size, colour, stock, active]);
        return;
      }
      const id = uuid(rawId, 'Variant');
      const [existing] = (await client.query<{ size: string; colour: string }>(
        'SELECT size, colour FROM variants WHERE id = $1 AND product_id = $2 FOR UPDATE', [id, product])).rows;
      if (!existing) throw new InputError('Variant not found.');
      const [reserved] = (await client.query<{ held: number }>(`
        SELECT COALESCE(SUM(oi.quantity),0)::integer AS held FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE variant_id = $1 AND o.payment_status = 'pending' AND o.reservation_until > now()`, [id])).rows;
      if (stock < reserved.held) throw new InputError('Stock cannot be set below the reserved quantity (' + reserved.held + ').');
      if (reserved.held && (existing.size !== size || existing.colour !== colour)) throw new InputError('Keep the size and colour while this option is reserved.');
      await client.query('UPDATE variants SET size = $2, colour = $3, stock = $4, active = $5 WHERE id = $1', [id, size, colour, stock, active]);
    });
  });
}

export async function saveZone(form: FormData) {
  await record('/admin/settings', async () => {
    const id = form.get('id') ? uuid(form.get('id'), 'Delivery zone') : randomUUID();
    const name = text(form.get('name'), 'Name', 90);
    const fee = integer(form.get('fee'), 'Fee in naira', 0, 100000) * 100;
    const estimate = text(form.get('estimate'), 'Delivery estimate', 90);
    const active = toggle(form, 'active');
    if (clientReview()) {
      await editReviewStore(store => {
        if (store.deliveryZones.some(zone => zone.name === name && zone.id !== id)) throw new InputError('This delivery area already exists.');
        const index = store.deliveryZones.findIndex(zone => zone.id === id);
        const zone = { id, name, fee_kobo: fee, estimate, active };
        if (index < 0) store.deliveryZones.push(zone);
        else store.deliveryZones[index] = zone;
      });
      return;
    }
    await rows(`INSERT INTO delivery_zones(id,name,fee_kobo,estimate,active) VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT(id) DO UPDATE SET name = EXCLUDED.name, fee_kobo = EXCLUDED.fee_kobo,
      estimate = EXCLUDED.estimate, active = EXCLUDED.active`, [id, name, fee, estimate, active]);
  });
}

export async function saveSales(form: FormData) {
  await record('/admin/settings', async () => {
    const enabled = toggle(form, 'sales');
    if (clientReview()) {
      await editReviewStore(store => {
        const inStock = store.products.some(product => product.status === 'published' && product.variants.some(option => option.active && option.available > 0));
        if (enabled && (!inStock || !store.deliveryZones.some(zone => zone.active))) {
          throw new InputError('Publish an in-stock product and activate a delivery area first.');
        }
        store.checkoutOpen = enabled;
      });
      return;
    }
    if (enabled) {
      if (!paymentMode()) throw new InputError('Set up the correct Paystack secret key before opening checkout.');
      origin();
      const [ready] = await rows<{ products: boolean; delivery: boolean }>(`
        SELECT EXISTS(SELECT 1 FROM products p JOIN variants v ON v.product_id = p.id
          WHERE p.status = 'published' AND ($1::boolean OR NOT p.demo) AND v.active AND v.stock > 0) AS products,
          EXISTS(SELECT 1 FROM delivery_zones WHERE active) AS delivery`, [localDemo()]);
      if (!ready.products || !ready.delivery) throw new InputError('Publish an in-stock product and activate a delivery area first.');
    }
    await rows('UPDATE shop_settings SET sales_open = $1 WHERE id = 1', [enabled]);
  });
}

export async function saveTryOnSettings(form: FormData) {
  await record('/admin/settings', async () => {
    const enabled = toggle(form, 'try_on_ai_enabled');
    const dailyLimit = integer(form.get('try_on_daily_limit'), 'Daily try-on limit', 0, 100000);
    if (clientReview()) {
      await editReviewStore(store => {
        store.tryOnAiEnabled = enabled;
        store.tryOnDailyLimit = dailyLimit;
      });
      return;
    }
    await rows('UPDATE shop_settings SET try_on_ai_enabled = $1, try_on_daily_limit = $2 WHERE id = 1', [enabled, dailyLimit]);
  });
}

export async function saveFulfillment(form: FormData) {
  const id = uuid(form.get('id'), 'Order');
  await record('/admin/orders/' + id, async () => {
    const status = text(form.get('status'), 'Fulfillment status', 20) as Order['fulfillment_status'];
    const tracking = text(form.get('tracking'), 'Tracking', 200, 0);
    const steps = fulfillmentSteps;
    if (!steps.includes(status)) throw new InputError('Fulfillment status is invalid.');
    if (clientReview()) return fulfillReviewOrder(id, status, tracking || null);
    await transaction(async client => {
      const [order] = (await client.query<Order>('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id])).rows;
      if (!order || order.payment_status !== 'paid') throw new InputError('Only verified paid orders can be fulfilled.');
      const current = steps.indexOf(order.fulfillment_status);
      if (steps.indexOf(status) < current || steps.indexOf(status) > current + 1) throw new InputError('Move through fulfillment one step at a time.');
      await client.query('UPDATE orders SET fulfillment_status = $2, tracking = $3 WHERE id = $1', [id, status, tracking || null]);
    });
  });
}

export async function checkPayment(form: FormData) {
  const id = uuid(form.get('id'), 'Order');
  await record('/admin/orders/' + id, async () => {
    if (clientReview()) throw new InputError('This is a test order.');
    const [order] = await rows<Order>('SELECT * FROM orders WHERE id = $1', [id]);
    if (!order || order.payment_mode === 'demo') throw new InputError('This order is not a Paystack payment.');
    await reconcile(order.reference, id);
  });
}

export async function retryReceipt(form: FormData) {
  const id = uuid(form.get('id'), 'Order');
  await record('/admin/orders/' + id, async () => {
    if (clientReview()) throw new InputError('Test orders do not send email.');
    await rows(`UPDATE email_outbox SET available_at = now(), attempts = 0 WHERE source_id = $1 AND sent_at IS NULL
      AND (attempts >= 8 OR available_at <= now())`, [id]);
    await sendOutbox(id);
  });
}

export async function resolveMessage(form: FormData) {
  await record('/admin/inquiries', async () => {
    if (clientReview()) throw new InputError('The client review uses Instagram for inquiries.');
    await rows('UPDATE inquiries SET handled = $2 WHERE id = $1', [uuid(form.get('id'), 'Message'), form.get('handled') === 'true']);
  });
}
