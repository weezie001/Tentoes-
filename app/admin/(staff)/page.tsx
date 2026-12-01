import { requireStaff } from '@/lib/auth';
import Link from 'next/link';
import { StaffHeading, Status, dateTime } from '@/components/staff';
import { storefrontMode } from '@/lib/catalogue';
import { rows } from '@/lib/db';
import type { Order } from '@/lib/orders';
import { recentReviewOrders } from '@/lib/review-orders';
import { reviewStore } from '@/lib/review-store';
import { clientReview } from '@/lib/runtime';
import { money } from '@/lib/types';

type Stats = { products: number; paid: number; to_ship: number; inquiries: number };

export default async function Dashboard() {
  await requireStaff();
  const review = clientReview();
  let stats: Stats;
  let latest: Pick<Order, 'id' | 'reference' | 'created_at' | 'total_kobo' | 'payment_status'>[];
  let mode;
  if (review) {
    const [store, orders] = await Promise.all([reviewStore(), recentReviewOrders()]);
    const paid = orders.filter(order => order.payment_status === 'paid');
    stats = {
      products: store.products.filter(product => product.status === 'published').length,
      paid: paid.length,
      to_ship: paid.filter(order => order.fulfillment_status === 'unfulfilled' || order.fulfillment_status === 'processing').length,
      inquiries: 0
    };
    latest = orders.slice(0, 5);
    mode = store.checkoutOpen ? 'rehearsal' : 'preview';
  } else {
    const [metrics, orders, storeMode] = await Promise.all([
      rows<Stats>(`SELECT
      (SELECT COUNT(*) FROM products WHERE status = 'published')::integer AS products,
      (SELECT COUNT(*) FROM orders WHERE payment_status = 'paid')::integer AS paid,
      (SELECT COUNT(*) FROM orders WHERE payment_status = 'paid' AND fulfillment_status IN ('unfulfilled','processing'))::integer AS to_ship,
      (SELECT COUNT(*) FROM inquiries WHERE NOT handled)::integer AS inquiries`),
      rows<Order>('SELECT * FROM orders ORDER BY created_at DESC LIMIT 5'),
      storefrontMode()
    ]);
    stats = metrics[0];
    latest = orders;
    mode = storeMode;
  }
  return <>
    <StaffHeading title="Store overview" note={review ? 'Manage the sample collection, test checkout and recent orders.' : 'Manage the collection, checkout and orders.'}><Status value={mode} /></StaffHeading>
    <div className="metrics">
      <Link href="/admin/products"><span>Published products</span><strong>{stats.products}</strong></Link>
      <Link href="/admin/orders?status=paid"><span>{review ? 'Successful test orders' : 'Paid orders'}</span><strong>{stats.paid}</strong></Link>
      <Link href="/admin/orders?status=paid"><span>To fulfil</span><strong>{stats.to_ship}</strong></Link>
      {!review && <Link href="/admin/inquiries"><span>Open inquiries</span><strong>{stats.inquiries}</strong></Link>}
    </div>
    <section className="staff-box"><div className="spread"><h2>Latest orders</h2><Link href="/admin/orders" className="underlined">All orders</Link></div>
      {latest.length ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Placed</th><th>Total</th><th>Payment</th></tr></thead><tbody>
        {latest.map(order => <tr key={order.id}><td><Link className="underlined" href={'/admin/orders/' + order.id}>{order.reference}</Link></td><td>{dateTime(order.created_at)}</td><td>{money(order.total_kobo)}</td><td><Status value={order.payment_status} /></td></tr>)}
      </tbody></table></div> : <p>Orders will appear here after checkout starts.</p>}
    </section>
  </>;
}
