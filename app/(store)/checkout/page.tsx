import Link from 'next/link';
import { CheckoutForm } from '@/components/checkout';
import { deliveryZones, storefrontMode } from '@/lib/catalogue';
import { hostedRehearsal } from '@/lib/runtime';
export const metadata = { title: 'Checkout', robots: { index: false } };
export default async function CheckoutPage() {
  const mode = await storefrontMode();
  const zones = mode === 'preview' ? [] : await deliveryZones();
  return <section className="section shell">
    <div className="page-hero"><Link className="underlined" href="/bag">Back to bag</Link><h1>Checkout</h1></div>
    <CheckoutForm zones={zones} mode={mode} sampleDetails={hostedRehearsal()} />
  </section>;
}
