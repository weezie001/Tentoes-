import type { Product, TryOnBuild, TryOnFit, TryOnSlot, Variant } from './types';

export type TryOnPlacement = {
  top: number;
  width: number;
  label: string;
};

export type SilhouetteKind = 'headshot' | 'upper_body' | 'full_body' | 'footwear' | 'carry';

export type TryOnPhotoGuide = {
  slot: TryOnSlot;
  silhouette: SilhouetteKind;
  highlightZone: 'head' | 'upper' | 'lower' | 'full' | 'feet' | 'carry';
  title: string;
  shortLabel: string;
  instruction: string;
  cameraFacing: 'user' | 'environment';
  replaceRule: string;
  tips: string[];
};

export type ResolvedTryOn = {
  enabled: boolean;
  slot: TryOnSlot;
  fit: TryOnFit;
  garmentUrl: string;
  isCutout: boolean;
  placement: TryOnPlacement;
  guide: TryOnPhotoGuide;
};

const slotLabels: Record<TryOnSlot, string> = {
  upper_body: 'Tops & Outerwear',
  lower_body: 'Bottoms',
  full_body: 'Full Outfit / Sets',
  headwear: 'Headwear',
  footwear: 'Footwear',
  accessory: 'Accessories'
};

export function tryOnSlotLabel(slot: TryOnSlot) {
  return slotLabels[slot];
}

export function defaultTryOnSlot(collection: string): TryOnSlot {
  const key = collection.toLowerCase();
  if (key.includes('headwear') || key.includes('beanie') || key.includes('hat') || key.includes('cap')) return 'headwear';
  if (key.includes('foot') || key.includes('shoe') || key.includes('sneaker') || key.includes('boot') || key.includes('slide')) return 'footwear';
  if (key.includes('bottom') || key.includes('short') || key.includes('trouser') || key.includes('pant')) return 'lower_body';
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
  if (slot === 'full_body') return { top: 28, width: 64, label: 'Full set' };
  if (slot === 'footwear') return { top: 72, width: 46, label: 'Footwear' };
  if (slot === 'accessory') return { top: 52, width: 42, label: 'Accessory' };
  return { top: 31, width: 58, label: 'Upper body' };
}

export function tryOnPhotoGuide(slot: TryOnSlot): TryOnPhotoGuide {
  if (slot === 'headwear') {
    return {
      slot,
      silhouette: 'headshot',
      highlightZone: 'head',
      title: 'Close-up headshot',
      shortLabel: 'Headshot reference',
      instruction: 'Center your face and head inside the guide with space above your crown so headwear is never cropped.',
      cameraFacing: 'user',
      replaceRule: 'Only headwear is added or replaced — your face, hair below the brim, clothes, and background stay untouched.',
      tips: [
        'Leave clear space above the top of your head',
        'Face forward in even front lighting',
        'Remove existing hats or hoods for the cleanest fit'
      ]
    };
  }
  if (slot === 'lower_body') {
    return {
      slot,
      silhouette: 'full_body',
      highlightZone: 'lower',
      title: 'Full-body standing photo',
      shortLabel: 'Full-body reference',
      instruction: 'Send a full-body photo standing straight so waist, hips, leg proportion, and length match your selected size.',
      cameraFacing: 'environment',
      replaceRule: 'Only your bottoms are replaced — your top, face, shoes, pose, and background stay untouched.',
      tips: [
        'Stand straight head-to-toe inside the silhouette',
        'Keep hands out of pockets so waist and thighs are visible',
        'Works with any full-body photo you already have'
      ]
    };
  }
  if (slot === 'full_body') {
    return {
      slot,
      silhouette: 'full_body',
      highlightZone: 'full',
      title: 'Full-body standing photo',
      shortLabel: 'Full-body reference',
      instruction: 'Stand head-to-toe inside the frame with arms relaxed so the full tracksuit or set drapes accurately.',
      cameraFacing: 'environment',
      replaceRule: 'Only your top and bottoms are replaced with the set — your face, shoes, pose, and background stay untouched.',
      tips: [
        'Keep your entire body head-to-toe in frame',
        'Stand facing forward with arms slightly relaxed',
        'Even lighting produces the cleanest fabric folds'
      ]
    };
  }
  if (slot === 'footwear') {
    return {
      slot,
      silhouette: 'footwear',
      highlightZone: 'feet',
      title: 'Feet & lower-leg close-up',
      shortLabel: 'Feet / shoes reference',
      instruction: 'Frame from your lower legs/ankles down to the floor with both feet clearly visible.',
      cameraFacing: 'environment',
      replaceRule: 'Only your footwear is replaced — your legs, trouser hems, socks, and floor stay untouched.',
      tips: [
        'Show both feet flat on the ground',
        'Angle one foot slightly if you want to see the side profile',
        'Keep the floor and lighting clean around your shoes'
      ]
    };
  }
  if (slot === 'accessory') {
    return {
      slot,
      silhouette: 'carry',
      highlightZone: 'carry',
      title: 'Upper / torso carry shot',
      shortLabel: 'Torso & carry reference',
      instruction: 'Frame your shoulders, torso, and hip so straps or carry pieces sit naturally on your body.',
      cameraFacing: 'user',
      replaceRule: 'Only the accessory is added — your clothes, face, pose, and background stay untouched.',
      tips: [
        'Keep shoulder and side hip clearly visible',
        'Stand facing forward or at a slight three-quarter turn',
        'Even front lighting helps realistic strap shadows'
      ]
    };
  }
  return {
    slot: 'upper_body',
    silhouette: 'upper_body',
    highlightZone: 'upper',
    title: 'Upper-body portrait',
    shortLabel: 'Upper-body reference',
    instruction: 'Frame from the top of your head down past your waist with shoulders and arms clearly visible (a full-body shot works too).',
    cameraFacing: 'user',
    replaceRule: 'Only your upper garment is replaced — your face, bottoms, hands, pose, and background stay untouched.',
    tips: [
      'Face forward with both shoulders and waist in frame',
      'Avoid thick coats covering your torso',
      'Your selected size controls shoulder drop, chest ease, and sleeve length'
    ]
  };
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
    placement: tryOnPlacement(slot),
    guide: tryOnPhotoGuide(slot)
  };
}

export function tryOnImage(product: Product) {
  const resolved = resolveTryOn(product);
  return resolved.enabled ? resolved.garmentUrl : null;
}

export type SizePreference = 'fitted' | 'relaxed' | 'oversized';

const ALPHA_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

function baselineAlphaIndex(heightCm: number, build: TryOnBuild): number {
  let idx = 2; // M
  if (heightCm < 166) idx = 1; // S
  else if (heightCm < 176) idx = 2; // M
  else if (heightCm < 185) idx = 3; // L
  else idx = 4; // XL

  if (build === 'slim') idx = Math.max(0, idx - 1);
  if (build === 'broad') idx = Math.min(ALPHA_ORDER.length - 1, idx + 1);
  return idx;
}

export function suggestSize(variants: Variant[], heightCm: number, preference: SizePreference, build: TryOnBuild = 'regular'): { size: string; note: string } | null {
  const sizes = Array.from(new Set(variants.map(v => v.size)));
  if (!sizes.length) return null;
  if (sizes.includes('OS')) return { size: 'OS', note: 'One-size Tentoes streetwear cut.' };

  const alphaSizes = sizes.filter(s => ALPHA_ORDER.includes(s.toUpperCase()));
  if (alphaSizes.length) {
    let targetIndex = baselineAlphaIndex(heightCm, build);
    if (preference === 'fitted') targetIndex = Math.max(0, targetIndex - 1);
    if (preference === 'oversized') targetIndex = Math.min(ALPHA_ORDER.length - 1, targetIndex + 1);

    const desired = ALPHA_ORDER[targetIndex];
    const match = alphaSizes.find(s => s.toUpperCase() === desired)
      ?? alphaSizes.reduce((best, current) =>
        Math.abs(ALPHA_ORDER.indexOf(current.toUpperCase()) - targetIndex) < Math.abs(ALPHA_ORDER.indexOf(best.toUpperCase()) - targetIndex) ? current : best
      );
    const available = variants.some(v => v.size === match && v.available > 0);
    return {
      size: match,
      note: available
        ? `Suggested for ${heightCm} cm (${build}, ${preference} drape).`
        : `${match} matches your profile (${preference} drape), currently preview/out of stock.`
    };
  }

  const numeric = sizes.map(s => ({ raw: s, num: Number(s) })).filter(x => Number.isFinite(x.num)).sort((a, b) => a.num - b.num);
  if (numeric.length) {
    const isShoe = numeric.some(n => n.num >= 38);
    if (isShoe) {
      const target = heightCm < 168 ? 40 : heightCm < 178 ? 42 : heightCm < 186 ? 44 : 45;
      const match = numeric.reduce((best, cur) => Math.abs(cur.num - target) < Math.abs(best.num - target) ? cur : best);
      return { size: match.raw, note: `Estimated EU ${match.raw} — pick your exact shoe size before generating.` };
    }
    let target = heightCm < 170 ? 30 : heightCm < 180 ? 32 : heightCm < 188 ? 34 : 36;
    if (build === 'slim') target -= 2;
    if (build === 'broad') target += 2;
    if (preference === 'oversized') target += 2;
    if (preference === 'fitted') target -= 2;
    const match = numeric.reduce((best, cur) => Math.abs(cur.num - target) < Math.abs(best.num - target) ? cur : best);
    return { size: match.raw, note: `Suggested waist ${match.raw} for ${heightCm} cm (${build}, ${preference} fit).` };
  }

  return { size: sizes[0], note: 'Standard Tentoes sizing.' };
}

export type SizeFitProfile = {
  summary: string;
  deltaLabel: string;
  promptGuidance: string;
};

export function describeSizeFit(
  slot: TryOnSlot,
  baseFit: TryOnFit,
  selectedSize: string | null | undefined,
  heightCm = 176,
  build: TryOnBuild = 'regular'
): SizeFitProfile {
  const cleanSize = (selectedSize || 'M').trim().toUpperCase();

  if (slot === 'headwear') {
    return {
      summary: `Size ${cleanSize} · Natural crown fit`,
      deltaLabel: 'Standard headwear fit',
      promptGuidance: `Size ${cleanSize} headwear: snug, natural fit sitting realistically around the crown and forehead with natural fabric tension and knit/panel contour, never floating or oversized.`
    };
  }

  if (slot === 'footwear') {
    return {
      summary: `Size ${cleanSize} · True-to-foot proportion`,
      deltaLabel: `Shoe size ${cleanSize}`,
      promptGuidance: `Footwear size ${cleanSize}: scale the shoe silhouette naturally to the person's actual feet and ankles with realistic ground contact shadow, sole thickness, and trouser-hem interaction.`
    };
  }

  if (slot === 'accessory') {
    return {
      summary: `Size ${cleanSize} · Natural carry scale`,
      deltaLabel: 'Standard scale',
      promptGuidance: `Accessory size ${cleanSize}: render at realistic real-world carry scale resting naturally with believable strap weight and shadow against the shopper's existing clothes.`
    };
  }

  let delta = 0;
  const alphaIdx = ALPHA_ORDER.indexOf(cleanSize);
  if (alphaIdx >= 0) {
    delta = alphaIdx - baselineAlphaIndex(heightCm, build);
  } else {
    const num = Number(cleanSize);
    if (Number.isFinite(num) && num >= 26 && num <= 44) {
      let baseWaist = heightCm < 170 ? 30 : heightCm < 180 ? 32 : heightCm < 188 ? 34 : 36;
      if (build === 'slim') baseWaist -= 2;
      if (build === 'broad') baseWaist += 2;
      delta = Math.round((num - baseWaist) / 2);
    }
  }

  // Factor in Tentoes base garment cut
  const effectiveOversize = delta + (baseFit === 'oversized' ? 0.5 : 0);

  if (slot === 'lower_body') {
    if (effectiveOversize <= -1) {
      return {
        summary: `Size ${cleanSize} · Slim / closer cut`,
        deltaLabel: 'Closer fit (-1)',
        promptGuidance: `Selected size ${cleanSize} on a ${heightCm} cm ${build} frame (closer/fitted cut): waistband sits cleanly at the waist, legs follow the thighs closely with minimal excess width, and hem sits slightly higher.`
      };
    }
    if (effectiveOversize >= 1) {
      return {
        summary: `Size ${cleanSize} · Baggy streetwear cut`,
        deltaLabel: 'Loose / baggy (+1)',
        promptGuidance: `Selected size ${cleanSize} on a ${heightCm} cm ${build} frame (relaxed/baggy streetwear fit): fuller leg width with natural heavy denim/fabric volume, slight drop in the rise, and longer hem drape.`
      };
    }
    return {
      summary: `Size ${cleanSize} · True Tentoes relaxed fit`,
      deltaLabel: 'True to size',
      promptGuidance: `Selected size ${cleanSize} on a ${heightCm} cm ${build} frame (true-to-size ${baseFit} fit): balanced waist and relaxed straight leg volume with natural crease folds.`
    };
  }

  // Upper body or Full body
  if (effectiveOversize <= -1) {
    return {
      summary: `Size ${cleanSize} · Fitted silhouette`,
      deltaLabel: 'Fitted (-1)',
      promptGuidance: `Selected size ${cleanSize} on a ${heightCm} cm ${build} frame (fitted/closer silhouette): shoulder seams sit right on the natural shoulder edge, closer chest contour with minimal excess cloth, shorter sleeves ending mid-bicep, and hem sitting right at the belt/waistline.`
    };
  }
  if (effectiveOversize >= 1.5) {
    return {
      summary: `Size ${cleanSize} · Heavy oversized drape`,
      deltaLabel: 'Oversized (+2)',
      promptGuidance: `Selected size ${cleanSize} on a ${heightCm} cm ${build} frame (generous oversized streetwear silhouette): noticeably dropped shoulder seams off the shoulder bone, wide boxy torso drape with realistic gravity folds, longer sleeves reaching the elbow, and lower hem falling past the hips.`
    };
  }
  if (effectiveOversize >= 0.5) {
    return {
      summary: `Size ${cleanSize} · Relaxed boxy drape`,
      deltaLabel: 'Relaxed (+1)',
      promptGuidance: `Selected size ${cleanSize} on a ${heightCm} cm ${build} frame (relaxed boxy streetwear fit): slightly dropped shoulder seams, roomy chest drape with natural fabric folds, sleeves ending just above the elbow, and hem falling just below the belt line.`
    };
  }
  return {
    summary: `Size ${cleanSize} · True Tentoes ${baseFit} fit`,
    deltaLabel: 'True to size',
    promptGuidance: `Selected size ${cleanSize} on a ${heightCm} cm ${build} frame (true-to-size ${baseFit} Tentoes fit): clean shoulder alignment, comfortable straight torso ease, standard streetwear sleeve length, and hem resting naturally over the waistband.`
  };
}
