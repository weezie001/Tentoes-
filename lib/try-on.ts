import type { Product, TryOnBuild, TryOnFabric, TryOnFit, TryOnSlot, Variant } from './types';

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
  fabric: TryOnFabric;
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

const fabricLabels: Record<TryOnFabric, string> = {
  heavyweight_cotton: 'Heavyweight Cotton (260–300gsm)',
  denim: 'Heavy Washed / Raw Denim',
  utility_nylon: 'Technical Utility Nylon / Ripstop',
  athletic_mesh: 'Athletic Mesh / Piqué Jersey',
  heavy_fleece: 'Heavy Brushed Fleece / Tracksuit',
  ribbed_knit: 'Ribbed Knit (Beanie / Balaclava)'
};

export function tryOnSlotLabel(slot: TryOnSlot) {
  return slotLabels[slot];
}

export function tryOnFabricLabel(fabric: TryOnFabric) {
  return fabricLabels[fabric];
}

export function defaultTryOnSlot(collection: string): TryOnSlot {
  const key = collection.toLowerCase();
  if (key.includes('headwear') || key.includes('beanie') || key.includes('hat') || key.includes('cap')) return 'headwear';
  if (key.includes('foot') || key.includes('shoe') || key.includes('sneaker') || key.includes('boot') || key.includes('slide')) return 'footwear';
  if (key.includes('bottom') || key.includes('short') || key.includes('trouser') || key.includes('pant') || key.includes('jean')) return 'lower_body';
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

export function defaultTryOnFabric(product: Pick<Product, 'name' | 'collection' | 'description'>): TryOnFabric {
  const haystack = `${product.name} ${product.collection} ${product.description}`.toLowerCase();
  if (haystack.includes('denim') || haystack.includes('jean')) return 'denim';
  if (haystack.includes('beanie') || haystack.includes('balaclava') || haystack.includes('knit')) return 'ribbed_knit';
  if (haystack.includes('jersey') || haystack.includes('polo') || haystack.includes('mesh')) return 'athletic_mesh';
  if (haystack.includes('utility') || haystack.includes('jacket') || haystack.includes('nylon') || haystack.includes('windbreaker')) return 'utility_nylon';
  if (haystack.includes('tracksuit') || haystack.includes('fleece') || haystack.includes('hoodie') || haystack.includes('sweat')) return 'heavy_fleece';
  return 'heavyweight_cotton';
}

export function fabricPhysicsPrompt(fabric: TryOnFabric): string {
  if (fabric === 'denim') {
    return 'MATERIAL & TEXTURE DEPTH (Heavy Streetwear Denim): Render stiff, heavyweight diagonal-twill denim with authentic weave grain, thick topstitched seam puckering, structured 3D cargo pockets/hardware/chains that hold firm sculptural volume, and wide angular knee/hip breaks — never soft or thin cloth.';
  }
  if (fabric === 'utility_nylon') {
    return 'MATERIAL & TEXTURE DEPTH (Technical Utility Nylon / Ripstop): Render crisp structured matte-to-semi-matte nylon/ripstop shell with sharp architectural creases, raised 3D utility pockets, realistic zipper/flap cast shadows, and subtle fabric sheen along fold ridges.';
  }
  if (fabric === 'athletic_mesh') {
    return 'MATERIAL & TEXTURE DEPTH (Athletic Mesh / Piqué Jersey): Render breathable perforated/piqué sportswear texture with crisp contrast collar structure, embroidered crest/badge depth, and clean athletic drape across the shoulders and chest.';
  }
  if (fabric === 'heavy_fleece') {
    return 'MATERIAL & TEXTURE DEPTH (Heavy Brushed Fleece / Tracksuit): Render thick plush heavyweight streetwear fleece with soft rounded sculptural folds, structured cuffs and waistbands, and deep matte shadow absorption.';
  }
  if (fabric === 'ribbed_knit') {
    return 'MATERIAL & TEXTURE DEPTH (Ribbed Knit Headwear): Render tangible vertical rib-knit texture and yarn depth with natural stretch tension around the head, realistic shadow cast onto the forehead/hairline, and crisp knit graphics.';
  }
  return 'MATERIAL & TEXTURE DEPTH (Heavyweight 280gsm Streetwear Cotton): Render thick, matte, high-GSM streetwear cotton with substantial weight, structured boxy hold, thick ribbed neckline, and deep sculptural folds — never thin, shiny, or clingy jersey.';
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
      instruction: 'Send a full-body photo standing straight so waist, rise, thigh width, and hem stacking match your selected size.',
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
      'Your selected size visibly changes shoulder drop, sleeve length, chest volume, and hem height'
    ]
  };
}

export function resolveTryOn(product: Product): ResolvedTryOn {
  const slot = product.try_on_slot ?? defaultTryOnSlot(product.collection);
  const fit = product.try_on_fit ?? defaultTryOnFit(product.collection);
  const fabric = product.try_on_fabric ?? defaultTryOnFabric(product);
  const garmentUrl = product.try_on_garment_url || product.image_url;
  const enabled = product.try_on_enabled ?? (slot !== 'accessory');
  const isCutout = garmentUrl.includes('/media/reel-piece-') || garmentUrl.endsWith('.png');
  return {
    enabled,
    slot,
    fit,
    fabric,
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
  else if (heightCm < 178) idx = 2; // M
  else if (heightCm < 186) idx = 3; // L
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

function bottomsDeltaSpec(cleanSize: string, delta: number, heightCm: number, build: TryOnBuild, explicitShorts: boolean): SizeFitProfile {
  const shortScale = delta <= -1
    ? 'snugger thigh contour and shorter hem ending cleanly ABOVE the knee (reconstruct bare knees and lower legs)'
    : delta >= 1.5
      ? 'very wide, boxy baggy leg openings dropping JUST BELOW the knee with heavy streetwear drape (keep bare lower calves exposed — NEVER extend into long pants)'
      : delta >= 0.5
        ? 'roomy wide-leg streetwear shorts dropping to the bottom of the knee / just below knee (keep bare lower calves exposed — NEVER extend into long pants)'
        : 'clean straight streetwear shorts landing squarely at mid-knee with bare lower calves visible';

  const longScale = delta <= -1
    ? 'slimmer leg contour with tapered ankle hem breaking cleanly right at the top of the shoe with minimal bunching'
    : delta >= 1.5
      ? 'very wide balloon/baggy leg volume with deep vertical folds pooling and stacking heavily over the top of the shoes'
      : delta >= 0.5
        ? 'loose straight-wide leg drape stacking cleanly over the top of the shoes'
        : 'clean straight leg width resting neatly over the top of the shoe with one subtle break';

  const legRule = explicitShorts
    ? `• SHORTS LOCK (STRICT): Image 2 is SHORTS — NEVER turn them into long pants. Completely erase any old long trousers below the short hem and reconstruct natural bare knees/calves matching Image 1's skin tone and lighting. Scale: ${shortScale}.`
    : [
        '• INSPECT IMAGE 2 BOTTOMS TYPE FIRST (NEVER CHANGE SHORTS INTO PANTS OR PANTS INTO SHORTS):',
        `  - IF Image 2 shows SHORTS: Keep them 100% as SHORTS with bare lower legs/calves exposed (erase old long trousers and reconstruct realistic bare legs/skin). Apply ${shortScale}.`,
        `  - IF Image 2 shows FULL-LENGTH TROUSERS / JEANS / JOGGERS: Keep them 100% FULL-LENGTH down to the shoes (never shorten into shorts). Apply ${longScale}.`
      ].join('\n');

  if (delta <= -1) {
    return {
      summary: `Size ${cleanSize} · Slim / tailored leg`,
      deltaLabel: 'Slim cut (-1)',
      promptGuidance: [
        `SIZE ${cleanSize} ON ${heightCm} cm ${build.toUpperCase()} BUILD — VISIBLY SLIM / CLOSER-CUT BOTTOMS:`,
        '• SILHOUETTE RESHAPE: Narrow the waist, hips, and legs inward compared to Image 1 (reconstruct exposed background around the narrower silhouette).',
        '• WAIST & RISE: Snug waistband sitting cleanly at the natural hip bone with a higher, crisp rise and zero crotch drop.',
        legRule
      ].join('\n')
    };
  }
  if (delta >= 1.5) {
    return {
      summary: `Size ${cleanSize} · Extra-baggy streetwear silhouette`,
      deltaLabel: 'Extra-baggy (+2)',
      promptGuidance: [
        `SIZE ${cleanSize} ON ${heightCm} cm ${build.toUpperCase()} BUILD — DRAMATICALLY OVERSIZED / WIDE BAGGY STREETWEAR BOTTOMS:`,
        '• SILHOUETTE RESHAPE: Visibly expand the hip, thigh, and leg width outward well beyond Image 1’s original bottoms outline.',
        '• WAIST & RISE: Relaxed low-slung streetwear rise with a visibly dropped crotch and generous volume across the seat and thighs.',
        legRule
      ].join('\n')
    };
  }
  if (delta >= 0.5) {
    return {
      summary: `Size ${cleanSize} · Relaxed baggy fit`,
      deltaLabel: 'Baggy (+1)',
      promptGuidance: [
        `SIZE ${cleanSize} ON ${heightCm} cm ${build.toUpperCase()} BUILD — RELAXED BAGGY STREETWEAR BOTTOMS:`,
        '• SILHOUETTE RESHAPE: Widen the thigh and leg volume noticeably beyond a fitted cut.',
        '• WAIST & RISE: Slightly relaxed rise with roomy hip/thigh ease and sturdy pocket volume.',
        legRule
      ].join('\n')
    };
  }
  return {
    summary: `Size ${cleanSize} · True straight streetwear fit`,
    deltaLabel: 'True to size',
    promptGuidance: [
      `SIZE ${cleanSize} ON ${heightCm} cm ${build.toUpperCase()} BUILD — TRUE-TO-SIZE STRAIGHT STREETWEAR BOTTOMS:`,
      '• WAIST & RISE: Balanced natural streetwear rise sitting neatly at the waist.',
      legRule
    ].join('\n')
  };
}

function upperSleeveAndShoulderRule(delta: number, explicitSleeveless: boolean): string {
  const sleevelessScale = delta <= -1
    ? 'narrower shoulder straps sitting cleanly inside the shoulder bone, snug high armholes close under the armpit, and full bare arms/shoulders exposed'
    : delta >= 2
      ? 'wider boxy streetwear shoulder straps reaching the outer shoulder edge (still 100% SLEEVELESS with zero sleeve fabric hanging onto the bicep), deeper/wider dropped armholes showing airy underarm room, and full bare arms exposed'
      : delta >= 1
        ? 'slightly wider boxy shoulder straps to the shoulder edge (100% SLEEVELESS, zero sleeves), noticeably deeper relaxed armholes, and full bare arms exposed'
        : 'balanced classic muscle-tank strap width aligned at the shoulder with clean mid-depth armholes and full bare arms exposed';

  if (explicitSleeveless) {
    return [
      '• SLEEVELESS / ARMLESS LOCK (STRICT — ZERO SLEEVES): Image 2 is a SLEEVELESS TANK / ARMLESS TOP. NEVER add sleeves of any length. Completely remove any sleeves from the shopper’s original shirt in Image 1 and realistically reconstruct their bare shoulders, deltoids, and full bare arms matching Image 1’s skin tone and lighting.',
      `• STRAPS & ARMHOLES: ${sleevelessScale}.`
    ].join('\n');
  }

  const shortScale = delta <= -1
    ? 'shoulder seams right on the natural shoulder bone (zero drop) with short close-fitting sleeves ending HIGH on the upper bicep exposing most of the arm'
    : delta >= 2
      ? 'deeply dropped shoulder seams 2.5–3.5 inches off the shoulder bone with wide boxy short sleeves extending all the way down to or slightly past the elbow crease'
      : delta >= 1
        ? 'clearly dropped shoulder seams 1.5–2.5 inches past the shoulder edge with wide boxy short sleeves ending just above or at the elbow'
        : 'shoulder seams at the natural shoulder edge with classic mid-bicep short sleeves well above the elbow';

  const longScale = delta <= -1
    ? 'shoulder seams right on the shoulder bone with slim close-fitting FULL WRIST-LENGTH sleeves and cuffs ending crisply right at the wrist bone (zero bunching)'
    : delta >= 2
      ? 'deeply dropped shoulder seams with very wide, roomy, billowing FULL WRIST-LENGTH sleeves whose ribbed/structured cuffs stack and bunch heavily over the wrist/top of the hand (NEVER shorten into short/elbow sleeves)'
      : delta >= 1
        ? 'dropped shoulder seams with relaxed wide FULL WRIST-LENGTH sleeves that stack gently above the wrist cuffs (NEVER shorten into short/elbow sleeves)'
        : 'natural shoulder alignment with clean FULL WRIST-LENGTH sleeves ending neatly at the wrist cuffs';

  return [
    '• INSPECT IMAGE 2 SLEEVE ARCHITECTURE FIRST (ABSOLUTE PRIORITY — NEVER ADD OR REMOVE SLEEVES):',
    `  - IF Image 2 is SLEEVELESS / ARMLESS (tank/vest): KEEP 100% SLEEVELESS — erase the shopper’s old sleeves and reconstruct bare shoulders and bare arms. Apply: ${sleevelessScale}.`,
    `  - IF Image 2 has SHORT SLEEVES (tee/polo/jersey): Keep short sleeves and apply: ${shortScale}.`,
    `  - IF Image 2 has LONG SLEEVES (hoodie/jacket/overshirt/long-sleeve top): KEEP FULL WRIST-LENGTH SLEEVES WITH ORIGINAL CUFFS INTACT — NEVER chop them to elbow/short sleeves. Apply: ${longScale}.`
  ].join('\n');
}

export function describeSizeFit(
  slot: TryOnSlot,
  baseFit: TryOnFit,
  selectedSize: string | null | undefined,
  heightCm = 176,
  build: TryOnBuild = 'regular',
  productName = ''
): SizeFitProfile {
  const cleanSize = (selectedSize || 'M').trim().toUpperCase();

  if (slot === 'headwear') {
    return {
      summary: `Size ${cleanSize} · Natural crown fit`,
      deltaLabel: 'Standard headwear fit',
      promptGuidance: `Size ${cleanSize} headwear: snug, natural crown contour sitting realistically around the head and forehead with authentic knit tension, never floating.`
    };
  }

  if (slot === 'footwear') {
    return {
      summary: `Size ${cleanSize} · True-to-foot proportion`,
      deltaLabel: `Shoe size ${cleanSize}`,
      promptGuidance: `Footwear size ${cleanSize}: scale the shoe silhouette naturally to the person's actual feet and ankles with realistic ground contact shadow, sole thickness, and trouser-hem overlap.`
    };
  }

  if (slot === 'accessory') {
    return {
      summary: `Size ${cleanSize} · Natural carry scale`,
      deltaLabel: 'Standard scale',
      promptGuidance: `Accessory size ${cleanSize}: render at realistic real-world carry scale resting naturally with believable strap tension and shadow against the shopper's existing clothes.`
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
      delta = (num - baseWaist) / 2;
    }
  }

  const explicitShorts = /\bshort(s)?\b/i.test(productName);
  const explicitSleeveless = /\b(sleeveless|tank|vest|muscle)\b/i.test(productName);
  if (slot === 'lower_body') {
    return bottomsDeltaSpec(cleanSize, delta, heightCm, build, explicitShorts);
  }

  // Upper body & Full body: keep strong visual separation between XS/S, M, L, XL, XXL
  // while strictly respecting Image 2's sleeve architecture (sleeveless vs short vs long)
  const sleeveRule = upperSleeveAndShoulderRule(delta, explicitSleeveless);
  const upperSpec = (() => {
    if (delta <= -1) {
      return {
        summary: `Size ${cleanSize} · Tight / cropped fitted cut`,
        deltaLabel: 'Fitted / cropped (-1)',
        promptGuidance: [
          `SIZE ${cleanSize} ON ${heightCm} cm ${build.toUpperCase()} BUILD — VISIBLY SMALL / FITTED STREETWEAR SILHOUETTE (MUST LOOK CLEARLY SMALLER THAN M/L/XL):`,
          '• SILHOUETTE RESHAPE: Physically SHRINK the garment inward compared to Image 1’s original shirt outline — reconstruct exposed bare skin, narrower waist sides, exposed waistband/belt, and background where the smaller garment no longer covers.',
          sleeveRule,
          '• TORSO & HEM: Narrow chest hugging the ribcage and waist closely with zero baggy drape; short cropped hem stopping RIGHT AT OR SLIGHTLY ABOVE the belt/waistline, fully exposing the bottoms waistband and pockets.',
          '• GRAPHIC SCALE: Because the garment canvas is narrow, the artwork spans almost edge-to-edge across the body with very little blank fabric margin.'
        ].join('\n')
      };
    }
    if (delta >= 2) {
      return {
        summary: `Size ${cleanSize} · Heavy oversized / baggy streetwear`,
        deltaLabel: 'Heavy oversized (+2)',
        promptGuidance: [
          `SIZE ${cleanSize} ON ${heightCm} cm ${build.toUpperCase()} BUILD — DRAMATICALLY OVERSIZED / HEAVY BAGGY STREETWEAR SILHOUETTE (MUST LOOK OBVIOUSLY BIGGER THAN S/M/L):`,
          '• SILHOUETTE RESHAPE: Physically EXPAND the garment’s torso width and hem length outward and downward far beyond Image 1’s original shirt outline (while strictly obeying the sleeve architecture of Image 2).',
          sleeveRule,
          '• TORSO & HEM: Very wide billowing boxy torso with visible air space around the waist and heavy vertical drape folds; LONG hem dropping WELL BELOW the hips/mid-fly, completely covering the waistband and top of the front pockets.',
          '• GRAPHIC SCALE: Keep the printed artwork at its real physical screen-print size so there is visibly generous blank fabric margin around the graphic on this huge garment canvas.'
        ].join('\n')
      };
    }
    if (delta >= 1) {
      return {
        summary: `Size ${cleanSize} · Oversized boxy streetwear`,
        deltaLabel: 'Oversized boxy (+1)',
        promptGuidance: [
          `SIZE ${cleanSize} ON ${heightCm} cm ${build.toUpperCase()} BUILD — NOTICEABLY OVERSIZED BOXY STREETWEAR SILHOUETTE:`,
          '• SILHOUETTE RESHAPE: Expand the torso width, volume, and hem length noticeably beyond a standard fitted cut (while strictly obeying the sleeve architecture of Image 2).',
          sleeveRule,
          '• TORSO & HEM: Roomy boxy chest and waist drape with deep gravity folds; lower hem falling past the belt line covering the waistband and upper pocket edge.',
          '• GRAPHIC SCALE: Real-size print framed by noticeably wide blank fabric margins on left, right, and bottom.'
        ].join('\n')
      };
    }
    const baseNote = baseFit === 'oversized' ? 'slightly relaxed streetwear' : baseFit === 'boxy' ? 'balanced boxy streetwear' : 'clean regular';
    return {
      summary: `Size ${cleanSize} · Standard ${baseNote} fit`,
      deltaLabel: 'True to size',
      promptGuidance: [
        `SIZE ${cleanSize} ON ${heightCm} cm ${build.toUpperCase()} BUILD — STANDARD TRUE-TO-SIZE ${baseNote.toUpperCase()} FIT:`,
        sleeveRule,
        '• TORSO & HEM: Comfortable straight torso without excessive billowing; hem rests cleanly right over the top of the waistband without covering the pockets.'
      ].join('\n')
    };
  })();

  if (slot === 'full_body') {
    const lowerPart = bottomsDeltaSpec(cleanSize, delta, heightCm, build, explicitShorts);
    return {
      summary: upperSpec.summary,
      deltaLabel: upperSpec.deltaLabel,
      promptGuidance: `${upperSpec.promptGuidance}\n\nMATCHING BOTTOMS FIT:\n${lowerPart.promptGuidance}`
    };
  }

  return upperSpec;
}
