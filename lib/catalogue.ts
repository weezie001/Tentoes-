import 'server-only';
import type { Client } from 'pg';
import { db, rows } from './db';
import { clientReview, hostedRehearsal, localDemo, paymentMode } from './runtime';
import { activeReviewZones, publishedReviewProducts, reviewStore } from './review-store';
import type { DeliveryZone, Product, StoreMode, Variant } from './types';

const publicProducts = 'p.status = \'published\' AND ($1::boolean OR NOT p.demo)';
const available = `GREATEST(0, v.stock - COALESCE((
  SELECT SUM(oi.quantity) FROM order_items oi JOIN orders o ON o.id = oi.order_id
  WHERE oi.variant_id = v.id AND o.payment_status = 'pending' AND o.reservation_until > now()
), 0))::integer`;

export async function storefrontMode(client?: Client, locked = false): Promise<StoreMode> {
  if (hostedRehearsal()) return (await reviewStore()).checkoutOpen ? 'rehearsal' : 'preview';
  const mode = paymentMode();
  if (!mode) return 'preview';
  const query = 'SELECT sales_open FROM shop_settings WHERE id = 1' + (locked ? ' FOR SHARE' : '');
  const result = client ? (await client.query<{sales_open: boolean}>(query)).rows : await rows<{sales_open: boolean}>(query);
  if (!result[0]?.sales_open) return 'preview';
  return mode === 'demo' ? 'rehearsal' : mode;
}

export async function catalogue(slug?: string): Promise<Product[]> {
  if (clientReview()) {
    return hostedRehearsal() ? publishedReviewProducts(await reviewStore()).filter(product => !slug || product.slug === slug) : [];
  }
  return db(async client => {
    const products = (await client.query<Omit<Product, 'variants'>>(`
      SELECT id, slug, name, description, collection, price_kobo, image_url, image_alt,
             gallery_urls, show_on_rack, rack_order,
             try_on_enabled, try_on_slot, try_on_garment_url, try_on_fit, try_on_fabric
      FROM products p WHERE ${publicProducts} AND ($2::text IS NULL OR p.slug = $2)
      ORDER BY created_at, slug`, [localDemo(), slug ?? null])).rows;
    if (!products.length) return [];
    const options = (await client.query<Variant & {product_id: string}>(`
      SELECT v.id, v.product_id, v.size, v.colour, ${available} AS available FROM variants v
      WHERE v.product_id = ANY($1::uuid[]) AND v.active ORDER BY v.colour, array_position(ARRAY['XS','S','M','L','XL','XXL'], v.size) NULLS LAST, v.size`,
      [products.map(product => product.id)])).rows;
    return products.map(product => ({ ...product, variants: options.filter(option => option.product_id === product.id) }));
  });
}

export async function deliveryZones(): Promise<DeliveryZone[]> {
  if (clientReview()) return hostedRehearsal() ? activeReviewZones(await reviewStore()) : [];
  return rows<DeliveryZone>('SELECT id, name, fee_kobo, estimate FROM delivery_zones WHERE active ORDER BY name');
}
