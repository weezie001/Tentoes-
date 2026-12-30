import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductShowcase } from '@/components/product-showcase';
import { catalogue, storefrontMode } from '@/lib/catalogue';
import { siteOrigin } from '@/lib/runtime';
import { tryOnSettings, visitorTryOnUsage } from '@/lib/tryon-jobs';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tryon?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [product] = await catalogue((await params).slug);
  if (!product) return { title: 'Piece unavailable' };
  const desc = product.description.slice(0, 155);
  return {
    title: product.name,
    description: desc,
    alternates: { canonical: '/shop/' + product.slug },
    openGraph: {
      type: 'website',
      title: product.name + ' | Ten Toes Network',
      description: desc,
      images: [{ url: product.image_url, alt: product.image_alt }]
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name + ' | Ten Toes Network',
      description: desc,
      images: [product.image_url]
    }
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [products, mode, tryOn, visitor] = await Promise.all([
    catalogue(slug), storefrontMode(), tryOnSettings(), visitorTryOnUsage()
  ]);
  const product = products[0];
  if (!product) notFound();
  const base = siteOrigin();
  const inStock = product.variants.some(v => v.available > 0);
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: [product.image_url, ...(product.gallery_urls ?? [])].map(src => (src.startsWith('http') ? src : base + src)),
    brand: { '@type': 'Brand', name: 'Ten Toes Network Worldwide' },
    category: product.collection,
    offers: {
      '@type': 'Offer',
      url: base + '/shop/' + product.slug,
      priceCurrency: 'NGN',
      price: (product.price_kobo / 100).toFixed(2),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
    }
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <ProductShowcase
        product={product}
        mode={mode}
        aiEnabled={tryOn.aiEnabled}
        liveAi={tryOn.liveAi}
        providerLabel={tryOn.providerLabel}
        visitorRemaining={visitor.remaining}
        visitorLimit={visitor.limit}
        initialTryOn={query.tryon === '1' || query.tryon === 'true'}
      />
    </>
  );
}
