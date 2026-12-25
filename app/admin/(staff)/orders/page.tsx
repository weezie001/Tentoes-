import { requireStaff } from '@/lib/auth';
import Link from 'next/link';
import { dateTime, StaffHeading, Status } from '@/components/staff';
import { rows } from '@/lib/db';
import type { Order } from '@/lib/orders';
import { recentReviewOrders } from '@/lib/review-orders';
import { clientReview } from '@/lib/runtime';
import { money } from '@/lib/types';

export default async function StaffOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireStaff();
  const { status = '', q = '' } = await searchParams;
  const review = clientReview();
  const selected = ['paid', 'pending', 'failed', 'review', 'refunded'].includes(status) ? status : '';
  const search = typeof q === 'string' ? q.trim().slice(0, 120) : '';
  const orders = review ? (await recentReviewOrders()).filter(order =>
    (!selected || selected === order.payment_status) && order.reference.toLowerCase().includes(search.toLowerCase())
  ) : await rows<Order>(`SELECT * FROM orders WHERE ($1 = '' OR payment_status = $1)
    AND ($2 = '' OR strpos(lower(reference),lower($2)) > 0 OR strpos(lower(email),lower($2)) > 0)
    ORDER BY created_at DESC LIMIT 100`, [selected, search]);

  return <>
    <StaffHeading title="Orders" note={review ? 'View the 30 most recent test orders and try fulfilment.' : 'Check payment and move verified orders through fulfilment.'}>
      <a className="button secondary small" href="/api/admin/orders/export">Export CSV</a>
    </StaffHeading>
    <section className="staff-box">
      <form className="order-filter"><label>{review ? 'Reference' : 'Reference or email'}<input name="q" defaultValue={search} maxLength={120} /></label>
        <label>Payment status<select name="status" defaultValue={selected}><option value="">All payments</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="failed">Failed</option><option value="refunded">Refunded</option>{!review && <option value="review">Review required</option>}</select></label>
        <button className="button dark small">Filter</button></form>
      {orders.length ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Placed</th><th>Total</th><th>Payment</th><th>Fulfilment</th></tr></thead><tbody>
        {orders.map(order => <tr key={order.id}><td><Link className="underlined" href={'/admin/orders/' + order.id}>{order.reference}</Link>{'name' in order && <><br /><small>{order.name} · {order.payment_mode}</small></>}</td>
          <td>{dateTime(order.created_at)}</td><td>{money(order.total_kobo)}</td><td><Status value={order.payment_status} /></td><td><Status value={order.fulfillment_status} /></td></tr>)}
      </tbody></table></div> : <p>No orders match the current view.</p>}
    </section>
  </>;
}
