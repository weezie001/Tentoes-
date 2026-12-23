import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductOptions } from '@/components/product-options';
import { DisplayPrice } from '@/components/store-currency';
import { catalogue, storefrontMode } from '@/lib/catalogue';
import { waitlist } from '@/lib/editorial';
import { resolveTryOn } from '@/lib/try-on';

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [product] = await catalogue((await params).slug);
  return product ? { title: product.name, description: product.description.slice(0, 155) } : { title: 'Piece unavailable' };
}
export default async function ProductPage({ params }: Props) {
  const [products, mode] = await Promise.all([catalogue((await params).slug), storefrontMode()]);
  const product = products[0];
  if (!product) notFound();
  const canTryOn = resolveTryOn(product).enabled;
  return <div className="section shell product-page">
    <div className="product-art"><img src={product.image_url} alt={product.image_alt} width="550" height="550" fetchPriority="high" /></div>
    <div className="product-info">
      <Link href="/shop" className="underlined">Back to collection</Link>
      <p className="mini">{product.collection}</p><h1>{product.name}</h1>
      {mode !== 'preview' && <p className="price"><DisplayPrice kobo={product.price_kobo} /></p>}
      <p className="product-description">{product.description}</p>
      {canTryOn && <div className="product-tryon-cta"><Link className="button secondary block" href={'/try-on?piece=' + encodeURIComponent(product.slug)}>Try this piece on</Link></div>}
      {mode === 'preview' ? <div><p className="notice">Sales open soon.</p><a href={waitlist} className="button red">Get drop updates</a></div> : <ProductOptions variants={product.variants} />}
      <details><summary>Delivery and order help</summary><p>Check your delivery area and total at checkout. <Link className="underlined" href="/shipping">Delivery information</Link></p></details>
    </div>
  </div>;
}
