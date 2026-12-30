import 'server-only';
import reviewCatalogue from './review-catalogue.json';
import { defaultRackSlugs } from './rack';
import { runtime } from './runtime';
import { defaultTryOnFabric, defaultTryOnFit, defaultTryOnSlot } from './try-on';
import type { DeliveryZone, Product, TryOnFit, TryOnSlot, Variant } from './types';
import { InputError } from './validation';

export type ReviewProduct = Omit<Product, 'variants'> & {
  status: 'draft' | 'published';
  variants: (Variant & { active: boolean })[];
};

export type ReviewStore = {
  products: ReviewProduct[];
  deliveryZones: (DeliveryZone & { active: boolean })[];
  checkoutOpen: boolean;
  tryOnAiEnabled?: boolean;
  tryOnDailyLimit?: number;
  tryOnVisitorLimit?: number;
  tryOnBudgetCents?: number;
  tryOnCostCents?: number;
  tryOnSpentCents?: number;
};

const key = 'settings/store.json';

export function reviewBucket() {
  const bucket = runtime().env.REVIEW_ORDERS;
  if (!bucket) throw new Error('Review storage is unavailable');
  return bucket;
}

const defaultGalleries: Record<string, string[]> = {
  'tentoes-fuck-tank': ['/media/products/TENTOES FUCK SLEEVELESS back.jpg'],
  'meez-fest-graphic-tee': ['/media/products/meez fest piece 2 back.jpg'],
  'tentoes-jersey-black': ['/media/products/Tentoes Jersey bb.jpg']
};

function normalizeProduct(product: ReviewProduct): ReviewProduct {
  const slot = product.try_on_slot ?? defaultTryOnSlot(product.collection);
  const fit = product.try_on_fit ?? defaultTryOnFit(product.collection);
  const defaultRackIndex = defaultRackSlugs.indexOf(product.slug);
  return {
    ...product,
    gallery_urls: Array.isArray(product.gallery_urls) ? product.gallery_urls : (defaultGalleries[product.slug] ?? []),
    show_on_rack: typeof product.show_on_rack === 'boolean' ? product.show_on_rack : defaultRackIndex >= 0,
    rack_order: typeof product.rack_order === 'number' ? product.rack_order : (defaultRackIndex >= 0 ? (defaultRackIndex + 1) * 10 : 100),
    try_on_enabled: product.try_on_enabled ?? slot !== 'accessory',
    try_on_slot: slot,
    try_on_garment_url: product.try_on_garment_url ?? null,
    try_on_fit: fit,
    try_on_fabric: product.try_on_fabric ?? defaultTryOnFabric(product)
  };
}

function initialStore(): ReviewStore {
  return {
    products: reviewCatalogue.products.map(product => normalizeProduct({
      ...product,
      try_on_slot: product.try_on_slot as TryOnSlot,
      try_on_fit: product.try_on_fit as TryOnFit,
      status: 'published',
      variants: product.variants.map(variant => ({ ...variant, active: true }))
    })),
    deliveryZones: reviewCatalogue.deliveryZones.map(zone => ({ ...zone, active: true })),
    checkoutOpen: true,
    tryOnAiEnabled: true,
    tryOnDailyLimit: 40,
    tryOnVisitorLimit: 4,
    tryOnBudgetCents: 1000,
    tryOnCostCents: 5,
    tryOnSpentCents: 0
  };
}

export async function reviewStore(): Promise<ReviewStore> {
  const object = await reviewBucket().get(key);
  if (!object) return initialStore();
  const parsed = await object.json<ReviewStore>();
  return {
    ...parsed,
    products: parsed.products.map(normalizeProduct),
    tryOnAiEnabled: parsed.tryOnAiEnabled ?? true,
    tryOnDailyLimit: parsed.tryOnDailyLimit ?? 40,
    tryOnVisitorLimit: parsed.tryOnVisitorLimit ?? 4,
    tryOnBudgetCents: parsed.tryOnBudgetCents ?? 1000,
    tryOnCostCents: parsed.tryOnCostCents ?? 5,
    tryOnSpentCents: parsed.tryOnSpentCents ?? 0
  };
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
