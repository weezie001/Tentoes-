import type { MetadataRoute } from 'next';
import { publicIndexable, siteOrigin } from '@/lib/runtime';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const base = siteOrigin();
  if (!publicIndexable()) {
    return {
      rules: { userAgent: '*', disallow: '/' }
    };
  }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/', '/bag', '/checkout', '/orders/', '/try-on']
    },
    sitemap: base + '/sitemap.xml',
    host: base
  };
}
