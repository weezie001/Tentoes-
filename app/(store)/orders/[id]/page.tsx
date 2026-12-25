import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SettleBag } from '@/components/checkout';
import { authorizedOrder, getCustomerOrder } from '@/lib/orders';
import { clientReview, hostedRehearsal } from '@/lib/runtime';
import { money } from '@/lib/types';

export const metadata = { title: 'Order status', robots: { index: false } };

export default async function OrderStatus({ params, searchParams }: { params: Promise<{id: string}>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  const rehearsal = hostedRehearsal();
  if ((clientReview() && !rehearsal) || !authorizedOrder(id, t)) notFound();
  const result = await getCustomerOrder(id);
  if (!result) notFound();
  const { order, items } = result;
  const paid = order.payment_status === 'paid';
  const expired = order.payment_status === 'pending' && order.reservation_until.getTime() <= Date.now();
  const pending = order.payment_status === 'pending' && !expired;
  const expiredMessage = rehearsal
    ? 'This test payment session expired. Return to your bag to try again.'
    : 'Your stock hold has expired. If you’ve paid, keep this page and contact Tentoes with the reference below.';
  const states = {
    pending: ['Payment pending', 'Payment hasn’t been confirmed yet. Refresh this page after paying.'],
    failed: ['Payment unsuccessful', 'This order hasn’t been paid. Return to your bag to try again.'],
    review: ['Order under review', 'The Tentoes team needs to check this payment. Keep the order reference and contact us for help.'],
    refunded: ['Order cancelled / refunded', 'This order has been cancelled or refunded by Ten Toes Network. Contact us if you have any questions.'],
    paid: ['Order confirmed', rehearsal ? 'Your test payment succeeded. This receipt is part of the Tentoes review.' : 'Your payment has been verified. Save this page to check delivery updates.']
  } as const;
  return <section className="section shell prose receipt">
    {!pending && <SettleBag orderId={id} paid={paid} items={items.map(({ variant_id, quantity }) => ({ variant_id, quantity }))} />}
    <p className="mini">{order.payment_mode !== 'live' ? 'Test order' : 'Ten Toes Network'}</p>
    <h1>{expired ? 'Order hold expired' : states[order.payment_status][0]}</h1>
    <p>{expired ? expiredMessage : states[order.payment_status][1]}</p>
    <p className="mono order-ref">{order.reference}</p>
    <div className="order-summary">{items.map(item => <div className="spread summary-item" key={item.variant_id}>
      <span>{item.quantity} × {item.name}<small>{item.colour} · {item.size}</small></span><strong>{money(item.price_kobo * item.quantity)}</strong>
    </div>)}<hr /><p className="spread"><span>Delivery · {order.zone}</span><span>{money(order.delivery_kobo)}</span></p><p className="spread total"><strong>Total</strong><strong>{money(order.total_kobo)}</strong></p>
    {paid && !rehearsal && <p>Delivery status: <strong>{order.fulfillment_status === 'unfulfilled' ? 'Awaiting fulfilment' : order.fulfillment_status}</strong>. {order.tracking && <>Tracking: {order.tracking}</>}</p>}</div>
    <div className="button-row">{paid ? <Link href="/shop" className="button dark">Back to collection</Link> : <Link href="/bag" className="button dark">Back to bag</Link>}<Link href="/contact" className="underlined">Get order help</Link></div>
  </section>;
}
