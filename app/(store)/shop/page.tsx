import type { Metadata } from 'next';
import { CatalogueGrid } from '@/components/catalogue-grid';
import { Lookbook } from '@/components/lookbook';
import { Rack } from '@/components/rack';
import { catalogue, storefrontMode } from '@/lib/catalogue';
import { archive, waitlist } from '@/lib/editorial';
import { selectRackProducts } from '@/lib/rack';

export const metadata: Metadata = { title: 'Collection' };

export default async function Shop() {
  const [products, mode] = await Promise.all([catalogue(), storefrontMode()]);
  const rackProducts = selectRackProducts(products);
  return <>
    <section className="page-hero shell"><p className="mini">{products.length ? 'Ten Toes Network' : 'Project Worldwide archive'}</p><h1>{products.length ? 'THE COLLECTION' : 'COLLECTION PREVIEW'}</h1>
      <p>{mode === 'preview' ? 'Explore the collection before sales open.' : mode === 'live' ? 'Explore the current drop.' : 'Use the sample stock and prices to try the store.'}</p></section>
    {products.length > 0 && <section className="section shell catalogue-section" aria-label="Products"><CatalogueGrid products={products} mode={mode} /></section>}
    <Lookbook />
    <section className="archive-panel">
      <div className="shell section-heading"><div><p className="mini">Interactive rail</p><h2>THE RACK</h2></div>{mode === 'preview' && <a href={waitlist} className="button light small">Get drop updates</a>}</div>
      {rackProducts.length > 0 ? <Rack products={rackProducts} storeMode={mode} compact /> : <Rack pieces={archive} compact />}
    </section>
  </>;
}
