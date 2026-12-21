import type { Metadata } from 'next';
import Link from 'next/link';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/space-grotesk/latin-700.css';
import { BagLink } from '@/components/bag';
import { CurrencyPicker, StoreCurrency } from '@/components/store-currency';
import { TypePreview } from '@/components/type-preview';
import { instagram, waitlist } from '@/lib/editorial';
import { storefrontCurrency } from '@/lib/exchange-rates';
import { hostedRehearsal, localDemo, setting } from '@/lib/runtime';
import './storefront.css';

export const dynamic = 'force-dynamic';
export function generateMetadata(): Metadata {
  return { robots: setting('TENTOES_ENV') === 'production' ? { index: true, follow: true } : { index: false, follow: false } };
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const demo = localDemo();
  const rehearsal = hostedRehearsal();
  const display = await storefrontCurrency();
  return <StoreCurrency display={display}><div className="storefront">
    <a className="skip-link" href="#main">Skip to content</a>
    {demo && <div className="rehearsal-banner">
      <span>Local store rehearsal · sample prices and stock · no charges</span>
      <div className="rehearsal-controls"><TypePreview /><Link href="/admin">Staff sign-in</Link></div>
    </div>}
    {rehearsal && <div className="rehearsal-banner">
      <span>Client review · sample prices and stock · no charges</span>
      <Link href="/shop">Try the store</Link>
    </div>}
    <header className="site-header">
      <Link href="/" className="wordmark" aria-label="Ten Toes Network home">
        <img src="/media/footprint.png" alt="" width="41" height="45" />
        <span>Ten Toes<span>Network Worldwide</span></span>
      </Link>
      <nav aria-label="Main"><Link href="/shop">Collection</Link><Link href="/try-on">Try on</Link><Link href="/journal">Journal</Link><Link href="/about">About</Link></nav>
      <div className="store-tools"><CurrencyPicker /><BagLink /></div>
    </header>
    <main id="main" tabIndex={-1}>{children}</main>
    <footer className="site-footer">
      <div className="footer-mark">
        <Link href="/" aria-label="Ten Toes Network home"><img src="/media/logo.png" alt="Ten Toes Network" width="160" height="160" loading="lazy" /></Link>
        <p>Be strong. Believe in what you feel.</p>
      </div>
      <nav aria-label="Explore"><h2>Explore</h2><Link href="/shop">Collection</Link><Link href="/try-on">AI Try-On</Link><Link href="/journal">Journal</Link><Link href="/about">About Tentoes</Link></nav>
      <nav aria-label="Help"><h2>Help</h2><Link href="/contact">Contact</Link><Link href="/shipping">Delivery and order help</Link><Link href="/privacy">Privacy</Link></nav>
      <nav aria-label="Follow"><h2>Follow</h2><a href={instagram}>Instagram</a><a href={waitlist}>Drop updates</a></nav>
      <p className="footer-credit">Ten Toes Network Worldwide</p>
    </footer>
  </div></StoreCurrency>;
}
