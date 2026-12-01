import { requireStaff } from '@/lib/auth';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { dateTime, Result, StaffHeading, Status } from '@/components/staff';
import { rows } from '@/lib/db';
import { getOrder } from '@/lib/orders';
import { reviewOrder } from '@/lib/review-orders';
import { clientReview } from '@/lib/runtime';
import { money } from '@/lib/types';
import { checkPayment, retryReceipt, saveFulfillment } from '../../actions';

const steps = [
  ['unfulfilled','Awaiting fulfilment'], ['processing','Processing'], ['dispatched','Dispatched'], ['delivered','Delivered']
] as const;

export default async function StaffOrder({ params, searchParams }: { params: Promise<{id: string}>; searchParams: Promise<{result?: string}> }) {
  await requireStaff();
  const { id } = await params;
  if (!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/.test(id)) notFound();
  const review = clientReview();
  const result = review ? await reviewOrder(id) : await getOrder(id);
  if (!result) notFound();
  const { order, items } = result;
  const email = review ? null : (await rows<{ attempts: number; sent_at: Date | null }>("SELECT attempts,sent_at FROM email_outbox WHERE source_id = $1 AND kind = 'receipt'", [id]))[0];
  const step = steps.findIndex(([key]) => key === order.fulfillment_status);
  return <><Link href="/admin/orders" className="underlined">All orders</Link><StaffHeading title={order.reference} note={dateTime(order.created_at)}><Status value={order.payment_status} /></StaffHeading><Result value={(await searchParams).result} />
    {'payment_note' in order && order.payment_note && <p className="notice" role="status">{order.payment_note}</p>}
    <div className="staff-detail">
      <section className="staff-box"><h2>Order items</h2>
        {items.map(item => <div className="spread summary-item" key={item.variant_id}><span>{item.quantity} × {item.name}<small>{item.colour} · {item.size}</small></span><strong>{money(item.price_kobo * item.quantity)}</strong></div>)}
        <hr /><p className="spread"><span>Subtotal</span><span>{money(order.subtotal_kobo)}</span></p>
        <p className="spread"><span>Delivery</span><span>{money(order.delivery_kobo)}</span></p><p className="spread total"><strong>Total</strong><strong>{money(order.total_kobo)}</strong></p>
      </section>
      <section className="staff-box"><h2>{review ? 'Delivery' : 'Customer and delivery'}</h2>
        {'name' in order && <><strong>{order.name}</strong><p>{order.email}<br />{order.phone}</p><p>{order.address}<br />{order.city}</p></>}
        <p>{order.zone}<br />{order.estimated_delivery}</p>
      </section>
    </div>
    <section className="staff-box">
      <div className="spread"><h2>Payment</h2><Status value={order.payment_mode} /></div>
      {order.paid_at && <p>Payment registered {dateTime(order.paid_at)}.</p>}
      {order.payment_mode !== 'demo' && order.payment_status !== 'paid' && order.payment_status !== 'review' && <form action={checkPayment}><input name="id" type="hidden" value={id} /><button className="button secondary small">Check Paystack</button></form>}
      {email && <p>Order email: {order.payment_mode === 'demo' ? 'Queued for rehearsal' : email.sent_at ? 'Sent' : email.attempts >= 8 ? 'Needs a retry' : 'Queued'}.</p>}
      {email && !email.sent_at && order.payment_mode !== 'demo' && <form action={retryReceipt}><input name="id" type="hidden" value={id} /><button className="button secondary small">Retry email</button></form>}
    </section>
    <section className="staff-box"><h2>Fulfilment</h2>
      {order.payment_status === 'paid' ? <form action={saveFulfillment} className="form-sheet staff-form"><input name="id" type="hidden" value={id} />
        <div className="field-pair"><label>Status<select name="status" defaultValue={order.fulfillment_status}>{steps.slice(step, step + 2).map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select></label>
          <label>Tracking reference<input name="tracking" maxLength={200} defaultValue={order.tracking ?? ''} /></label></div>
        <button className="button dark">Save fulfilment</button>
      </form> : <p>{order.payment_status === 'review' ? 'Check the payment and contact the customer before fulfilling this order.' : 'Fulfilment opens after payment is verified.'}</p>}
    </section>
  </>;
}
