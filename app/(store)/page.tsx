import Link from 'next/link';
import { CampaignMotion } from '@/components/campaign-motion';
import { CollectionPreview, DropUpdates, InstagramGallery, JournalFeature } from '@/components/home-editorial';
import { Lookbook } from '@/components/lookbook';
import { LogoOpening } from '@/components/logo-opening';
import { Rack } from '@/components/rack';
import { archive, reel } from '@/lib/editorial';
import { catalogue, storefrontMode } from '@/lib/catalogue';
import { selectRackProducts } from '@/lib/rack';
import './campaign.css';
import './homepage.css';

export default async function Home() {
  const [products, mode] = await Promise.all([catalogue(), storefrontMode()]);
  const active = mode === 'live';
  const rackProducts = selectRackProducts(products);
  return <>
    <LogoOpening active={active} />

    <section className="rack-hero" id="rack" aria-labelledby="rack-title">
      <div className="hero-title shell">
        <div><p className="mini">Project Worldwide · Live Rack</p><h2 id="rack-title">The Rack.</h2></div>
        <Link href="/shop" className="button secondary">View the collection</Link>
      </div>
      {rackProducts.length > 0 ? <Rack products={rackProducts} storeMode={mode} /> : <Rack pieces={archive} />}
      <div className="hero-bottom shell"><span>Glide across the hangers or click any piece to inspect, pick a size, or try it on.</span><a href={reel}>Original campaign reel</a></div>
    </section>

    <CollectionPreview />
    <CampaignMotion />
    <Lookbook />

    <section className="campaign-community home-network" aria-labelledby="home-network-title">
      <img src="/media/campaign/together.webp" alt="Two people in Tentoes streetwear leaning together by a railing" width="1376" height="1720" loading="lazy" />
      <div>
        <h2 id="home-network-title">Inside the Network</h2>
        <p>Tentoes is building a community for the people who make the work, from photographers and stylists to designers and models.</p>
        <dl className="home-network-programs">
          <div><dt>Creative Connect</dt><dd>A place to show your work and find people to create with.</dd></div>
          <div><dt>Confidence Stories</dt><dd>A space for creatives to share their journeys in their own words.</dd></div>
        </dl>
        <div className="button-row">
          <Link href="/contact" className="button light">Work with Tentoes</Link>
          <Link href="/about" className="underlined">About the Network</Link>
        </div>
      </div>
    </section>

    <JournalFeature />
    <InstagramGallery />
    <DropUpdates />
  </>;
}
