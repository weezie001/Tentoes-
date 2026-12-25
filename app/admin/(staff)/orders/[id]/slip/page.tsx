import { requireStaff } from '@/lib/auth';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { dateTime, Status } from '@/components/staff';
import { getOrder } from '@/lib/orders';
import { reviewOrder } from '@/lib/review-orders';
import { clientReview } from '@/lib/runtime';
import { money } from '@/lib/types';

export default async function PackingSlip({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/.test(id)) notFound();
  const review = clientReview();
  const result = review ? await reviewOrder(id) : await getOrder(id);
  if (!result) notFound();
  const { order, items } = result;
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);

  return <div className="packing-slip-wrap">
    <div className="spread no-print" style={{ marginBottom: '1rem' }}>
      <Link href={`/admin/orders/${id}`} className="underlined">Back to order</Link>
      <PrintButton />
    </div>
    <article className="packing-slip">
      <header className="spread packing-slip-head">
        <div>
          <p className="mini">Ten Toes Network Worldwide</p>
          <h1>PACKING SLIP</h1>
          <p><strong>{order.reference}</strong> · {dateTime(order.created_at)}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <Status value={order.payment_status} />
          {order.tracking && <p><small>Tracking: {order.tracking}</small></p>}
        </div>
      </header>

      <section className="packing-slip-meta">
        <div>
          <h3>Deliver to</h3>
          {'name' in order ? (
            <p><strong>{order.name}</strong><br />{order.phone}<br />{order.address}<br />{order.city}</p>
          ) : (
            <p><strong>Review sample recipient</strong></p>
          )}
        </div>
        <div>
          <h3>Dispatch zone</h3>
          <p><strong>{order.zone}</strong><br />{order.estimated_delivery}<br />Items: {totalQty}</p>
        </div>
      </section>

      <table>
        <thead>
          <tr><th>Item</th><th>Size</th><th>Colour</th><th>Qty</th><th>Amount</th></tr>
        </thead>
        <tbody>
          {items.map(item => (
            <tr key={item.variant_id}>
              <td><strong>{item.name}</strong></td>
              <td>{item.size}</td>
              <td>{item.colour}</td>
              <td>{item.quantity}</td>
              <td>{money(item.price_kobo * item.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="packing-slip-totals">
        <p className="spread"><span>Subtotal</span><span>{money(order.subtotal_kobo)}</span></p>
        <p className="spread"><span>Delivery ({order.zone})</span><span>{money(order.delivery_kobo)}</span></p>
        <p className="spread total"><strong>Total</strong><strong>{money(order.total_kobo)}</strong></p>
      </footer>
    </article>
  </div>;
}
