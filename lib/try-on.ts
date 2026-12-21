import type { Product } from './types';

/**
 * Transparent garment stills from the Project Worldwide reel. They let the
 * starter try-on work without sending a shopper's photo to a third party.
 * A production image model can replace this map without changing the UI.
 */
const garmentMap: Record<string, string> = {
  'dove-graphic-tee': '/media/reel-piece-6.webp',
  'footprint-graphic-tee': '/media/reel-piece-0.webp',
  'photo-graphic-tee': '/media/reel-piece-1.webp',
  'project-worldwide-white-shirt': '/media/reel-piece-2.webp',
  'project-worldwide-black-shirt': '/media/reel-piece-6.webp',
  'no-fair-play-tank': '/media/reel-piece-3.webp',
  'tentoes-fuck-tank': '/media/reel-piece-4.webp',
  'meez-fest-graphic-tee': '/media/reel-piece-5.webp',
  'tentoes-jersey-black': '/media/reel-piece-7.webp',
  'tentoes-colourblock-polo': '/media/reel-piece-8.webp'
};

export function tryOnImage(product: Product) {
  return garmentMap[product.slug] ?? null;
}

export function tryOnPlacement(collection: string) {
  if (collection === 'Headwear') return { top: 25, width: 40 };
  if (collection === 'Bottoms') return { top: 67, width: 56 };
  if (collection === 'Bags & Accessories') return { top: 58, width: 45 };
  return { top: 48, width: 70 };
}
