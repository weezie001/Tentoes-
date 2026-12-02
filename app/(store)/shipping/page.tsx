import Link from 'next/link';
import { deliveryZones, storefrontMode } from '@/lib/catalogue';
import { DisplayPrice } from '@/components/store-currency';
export const metadata = { title: 'Delivery and order help' };
export default async function Shipping() {
  const [zones, mode] = await Promise.all([deliveryZones(), storefrontMode()]);
  return <article className="section shell prose">
    <h1>Delivery and order help</h1>
    {mode === 'preview' ? <p>Delivery areas and charges will be available when checkout opens.</p> : <>
      <p>Choose your delivery area at checkout to see the fee and estimated delivery time.</p>
      {zones.length > 0 && <dl className="shipping-list">{zones.map(zone => <div key={zone.id}><dt>{zone.name}</dt><dd><DisplayPrice kobo={zone.fee_kobo} /> · {zone.estimate}</dd></div>)}</dl>}
    </>}
    <h2>Order updates</h2><p>Save the link on your order confirmation page to check its status. If you need help with a delivery, return or exchange, contact Tentoes with your order reference.</p>
    <Link href="/contact" className="button dark">Contact Tentoes</Link>
  </article>;
}
