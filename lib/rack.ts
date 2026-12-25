import type { Product } from './types';

export const defaultRackSlugs = [
  'dove-graphic-tee',
  'footprint-graphic-tee',
  'project-worldwide-white-shirt',
  'tentoes-jersey-black',
  'tentoes-colourblock-polo',
  'meez-fest-graphic-tee',
  'no-fair-play-tank',
  'utility-tracksuit-grey',
  'black-denim-cargo-shorts',
  'tentoes-utility-jacket',
  'tentoes-beanie-red',
  'photo-graphic-tee'
];

export function selectRackProducts(products: Product[], limit = 12): Product[] {
  const curated = products
    .filter(product => product.show_on_rack)
    .sort((a, b) => (a.rack_order ?? 100) - (b.rack_order ?? 100) || a.name.localeCompare(b.name));
  if (curated.length > 0) return curated.slice(0, limit);

  const bySlug = new Map(products.map(product => [product.slug, product]));
  const ordered: Product[] = [];
  for (const slug of defaultRackSlugs) {
    const match = bySlug.get(slug);
    if (match) ordered.push(match);
  }
  for (const product of products) {
    if (ordered.length >= limit) break;
    if (!ordered.some(item => item.id === product.id)) ordered.push(product);
  }
  return ordered.slice(0, limit);
}
