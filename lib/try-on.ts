import type { Product, TryOnFit, TryOnSlot, Variant } from './types';

export type TryOnPlacement = {
  top: number;
  width: number;
  label: string;
};

export type ResolvedTryOn = {
  enabled: boolean;
  slot: TryOnSlot;
  fit: TryOnFit;
  garmentUrl: string;
  isCutout: boolean;
  placement: TryOnPlacement;
};

const slotLabels: Record<TryOnSlot, string> = {
  upper_body: 'Top / Layer',
  lower_body: 'Bottoms',
  full_body: 'Full Set',
  headwear: 'Headwear',
  accessory: 'Accessory'
};

export function tryOnSlotLabel(slot: TryOnSlot) {
  return slotLabels[slot];
}

export function defaultTryOnSlot(collection: string): TryOnSlot {
  const key = collection.toLowerCase();
  if (key.includes('headwear') || key.includes('beanie') || key.includes('hat')) return 'headwear';
  if (key.includes('bottom') || key.includes('short') || key.includes('trouser')) return 'lower_body';
  if (key.includes('tracksuit') || key.includes('set')) return 'full_body';
  if (key.includes('bag') || key.includes('accessor')) return 'accessory';
  return 'upper_body';
}

export function defaultTryOnFit(collection: string): TryOnFit {
  const key = collection.toLowerCase();
  if (key.includes('overshirt') || key.includes('outerwear') || key.includes('worldwide')) return 'oversized';
  if (key.includes('tee') || key.includes('tank') || key.includes('jersey')) return 'boxy';
  return 'regular';
}

export function tryOnPlacement(slot: TryOnSlot): TryOnPlacement {
  if (slot === 'headwear') return { top: 10, width: 34, label: 'Headwear' };
  if (slot === 'lower_body') return { top: 56, width: 52, label: 'Bottoms' };
  if (slot === 'full_body') return { top: 30, width: 66, label: 'Full set' };
  if (slot === 'accessory') return { top: 52, width: 42, label: 'Accessory' };
  return { top: 31, width: 58, label: 'Upper body' };
}

export function resolveTryOn(product: Product): ResolvedTryOn {
  const slot = product.try_on_slot ?? defaultTryOnSlot(product.collection);
  const fit = product.try_on_fit ?? defaultTryOnFit(product.collection);
  const garmentUrl = product.try_on_garment_url || product.image_url;
  const enabled = product.try_on_enabled ?? (slot !== 'accessory');
  const isCutout = garmentUrl.includes('/media/reel-piece-') || garmentUrl.endsWith('.png');
  return {
    enabled,
    slot,
    fit,
    garmentUrl,
    isCutout,
    placement: tryOnPlacement(slot)
  };
}

export function tryOnImage(product: Product) {
  const resolved = resolveTryOn(product);
  return resolved.enabled ? resolved.garmentUrl : null;
}

export type SizePreference = 'fitted' | 'relaxed' | 'oversized';

export function suggestSize(variants: Variant[], heightCm: number, preference: SizePreference): { size: string; note: string } | null {
  const sizes = Array.from(new Set(variants.map(v => v.size)));
  if (!sizes.length) return null;
  if (sizes.includes('OS')) return { size: 'OS', note: 'One-size streetwear cut.' };

  const orderedAlpha = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const alphaSizes = sizes.filter(s => orderedAlpha.includes(s));
  if (alphaSizes.length) {
    let targetIndex = 2; // M
    if (heightCm < 166) targetIndex = 1; // S
    else if (heightCm < 176) targetIndex = 2; // M
    else if (heightCm < 185) targetIndex = 3; // L
    else targetIndex = 4; // XL

    if (preference === 'fitted') targetIndex = Math.max(0, targetIndex - 1);
    if (preference === 'oversized') targetIndex = Math.min(orderedAlpha.length - 1, targetIndex + 1);

    const desired = orderedAlpha[targetIndex];
    const match = alphaSizes.includes(desired)
      ? desired
      : alphaSizes.reduce((best, current) =>
          Math.abs(orderedAlpha.indexOf(current) - targetIndex) < Math.abs(orderedAlpha.indexOf(best) - targetIndex) ? current : best
        );
    const available = variants.some(v => v.size === match && v.available > 0);
    return {
      size: match,
      note: available
        ? `Suggested for ${heightCm} cm (${preference} drape).`
        : `${match} matches your profile (${preference} drape), currently out of stock.`
    };
  }

  const numeric = sizes.map(s => ({ raw: s, num: Number(s) })).filter(x => Number.isFinite(x.num)).sort((a, b) => a.num - b.num);
  if (numeric.length) {
    const target = heightCm < 170 ? 30 : heightCm < 180 ? 32 : heightCm < 188 ? 34 : 36;
    const adjusted = preference === 'oversized' ? target + 2 : preference === 'fitted' ? target - 2 : target;
    const match = numeric.reduce((best, cur) => Math.abs(cur.num - adjusted) < Math.abs(best.num - adjusted) ? cur : best);
    return { size: match.raw, note: `Suggested waist ${match.raw} for ${heightCm} cm (${preference} fit).` };
  }

  return { size: sizes[0], note: 'Standard Tentoes sizing.' };
}
