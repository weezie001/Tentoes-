import type { MetadataRoute } from 'next';
import { catalogue } from '@/lib/catalogue';
import { journals } from '@/lib/editorial';
import { siteOrigin } from '@/lib/runtime';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteOrigin();
  const now = new Date();
  let products: Awaited<ReturnType<typeof catalogue>> = [];
  try {
    products = await catalogue();
  } catch {
    products = [];
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: base + '/', lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: base + '/shop', lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: base + '/journal', lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: base + '/about', lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: base + '/contact', lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: base + '/shipping', lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: base + '/privacy', lastModified: now, changeFrequency: 'monthly', priority: 0.4 }
  ];

  const journalRoutes: MetadataRoute.Sitemap = journals.map(entry => ({
    url: base + '/journal/' + entry.slug,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.65
  }));

  const productRoutes: MetadataRoute.Sitemap = products.map(product => ({
    url: base + '/shop/' + product.slug,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.85
  }));

  return [...staticRoutes, ...productRoutes, ...journalRoutes];
}
