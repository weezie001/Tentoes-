export type StoreMode = 'preview' | 'rehearsal' | 'test' | 'live';
export const fulfillmentSteps = ['unfulfilled', 'processing', 'dispatched', 'delivered'] as const;
export const tryOnSlots = ['upper_body', 'lower_body', 'full_body', 'headwear', 'footwear', 'accessory'] as const;
export const tryOnFits = ['oversized', 'regular', 'boxy'] as const;
export const tryOnFabrics = ['heavyweight_cotton', 'denim', 'utility_nylon', 'athletic_mesh', 'heavy_fleece', 'ribbed_knit'] as const;
export const tryOnBuilds = ['slim', 'regular', 'athletic', 'broad'] as const;
export type TryOnSlot = typeof tryOnSlots[number];
export type TryOnFit = typeof tryOnFits[number];
export type TryOnFabric = typeof tryOnFabrics[number];
export type TryOnBuild = typeof tryOnBuilds[number];
export type TryOnProviderId = 'gemini' | 'openai' | 'fashn' | 'fal' | 'rehearsal';
export type TryOnJobStatus = 'queued' | 'processing' | 'ready' | 'failed';

export type Variant = {
  id: string;
  size: string;
  colour: string;
  available: number;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  collection: string;
  price_kobo: number;
  image_url: string;
  image_alt: string;
  gallery_urls?: string[];
  show_on_rack?: boolean;
  rack_order?: number;
  try_on_enabled?: boolean;
  try_on_slot?: TryOnSlot | null;
  try_on_garment_url?: string | null;
  try_on_fit?: TryOnFit | null;
  try_on_fabric?: TryOnFabric | null;
  variants: Variant[];
};

export type CartEntry = { variantId: string; quantity: number };
export type DeliveryZone = { id: string; name: string; fee_kobo: number; estimate: string };
export type QuoteLine = CartEntry & {
  name: string;
  slug: string;
  size: string;
  colour: string;
  image: string;
  price: number;
  available: number;
  problem?: string;
};

export function money(kobo: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: kobo % 100 ? 2 : 0 }).format(kobo / 100);
}
