import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductShowcase } from '@/components/product-showcase';
import { catalogue, storefrontMode } from '@/lib/catalogue';
import { tryOnSettings } from '@/lib/tryon-jobs';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tryon?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [product] = await catalogue((await params).slug);
  return product ? { title: product.name, description: product.description.slice(0, 155) } : { title: 'Piece unavailable' };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [products, mode, tryOn] = await Promise.all([catalogue(slug), storefrontMode(), tryOnSettings()]);
  const product = products[0];
  if (!product) notFound();

  return (
    <ProductShowcase
      product={product}
      mode={mode}
      aiEnabled={tryOn.aiEnabled}
      liveAi={tryOn.liveAi}
      providerLabel={tryOn.providerLabel}
      initialTryOn={query.tryon === '1' || query.tryon === 'true'}
    />
  );
}
