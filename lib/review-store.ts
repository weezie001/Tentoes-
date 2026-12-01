import 'server-only';
import reviewCatalogue from './review-catalogue.json';
import { runtime } from './runtime';
import type { DeliveryZone, Product, Variant } from './types';
import { InputError } from './validation';

export type ReviewProduct = Omit<Product, 'variants'> & {
  status: 'draft' | 'published';
  variants: (Variant & { active: boolean })[];
};

type ReviewStore = {
  products: ReviewProduct[];
  deliveryZones: (DeliveryZone & { active: boolean })[];
  checkoutOpen: boolean;
};

const key = 'settings/store.json';

export function reviewBucket() {
  const bucket = runtime().env.REVIEW_ORDERS;
  if (!bucket) throw new Error('Review storage is unavailable');
  return bucket;
}

function initialStore(): ReviewStore {
  return {
    products: reviewCatalogue.products.map(product => ({
      ...product, status: 'published', variants: product.variants.map(variant => ({ ...variant, active: true }))
    })),
    deliveryZones: reviewCatalogue.deliveryZones.map(zone => ({ ...zone, active: true })),
    checkoutOpen: true
  };
}

export async function reviewStore() {
  const object = await reviewBucket().get(key);
  return object ? object.json<ReviewStore>() : initialStore();
}

export async function editReviewStore(edit: (store: ReviewStore) => void | Promise<void>) {
  const bucket = reviewBucket();
  const object = await bucket.get(key);
  const store = object ? await object.json<ReviewStore>() : initialStore();
  await edit(store);
  const onlyIf = new Headers(object ? { 'If-Match': '"' + object.etag + '"' } : { 'If-None-Match': '*' });
  if (!await bucket.put(key, JSON.stringify(store), { onlyIf })) {
    throw new InputError('The sample store changed. Check the current values and try again.', 409);
  }
}

export function publishedReviewProducts(store: ReviewStore): Product[] {
  return store.products.filter(product => product.status === 'published').map(product => ({
    ...product, variants: product.variants.filter(option => option.active)
  }));
}

export function activeReviewZones(store: ReviewStore): DeliveryZone[] {
  return store.deliveryZones.filter(zone => zone.active);
}
