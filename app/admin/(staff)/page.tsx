import { requireStaff } from '@/lib/auth';
import Link from 'next/link';
import { StaffHeading, Status, dateTime } from '@/components/staff';
import { storefrontMode } from '@/lib/catalogue';
import { rows } from '@/lib/db';
import type { Order } from '@/lib/orders';
import { recentReviewOrders } from '@/lib/review-orders';
import { reviewStore } from '@/lib/review-store';
import { clientReview } from '@/lib/runtime';
import { tryOnMetrics, tryOnSettings } from '@/lib/tryon-jobs';
import { money } from '@/lib/types';

type Stats = {
  products: number;
  paid: number;
  to_ship: number;
  inquiries: number;
  revenue_kobo: number;
  revenue_7d_kobo: number;
};

type LowStockRow = { id: string; name: string; collection: string; stock: number };

export default async function Dashboard() {
  await requireStaff();
  const review = clientReview();
  let stats: Stats;
  let latest: Pick<Order, 'id' | 'reference' | 'created_at' | 'total_kobo' | 'payment_status'>[];
  let lowStock: LowStockRow[];
  let mode;
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  if (review) {
    const [store, orders] = await Promise.all([reviewStore(), recentReviewOrders()]);
    const paid = orders.filter(order => order.payment_status === 'paid');
    stats = {
      products: store.products.filter(product => product.status === 'published').length,
      paid: paid.length,
      to_ship: paid.filter(order => order.fulfillment_status === 'unfulfilled' || order.fulfillment_status === 'processing').length,
      inquiries: 0,
      revenue_kobo: paid.reduce((sum, order) => sum + order.total_kobo, 0),
      revenue_7d_kobo: paid.filter(order => order.created_at.getTime() >= sevenDaysAgo).reduce((sum, order) => sum + order.total_kobo, 0)
    };
    latest = orders.slice(0, 5);
    lowStock = store.products
      .filter(p => p.status === 'published')
      .map(p => ({
        id: p.id,
        name: p.name,
        collection: p.collection,
        stock: p.variants.reduce((sum, v) => sum + (v.active ? v.available : 0), 0)
      }))
      .filter(p => p.stock <= 3)
      .sort((a, b) => a.stock - b.stock);
    mode = store.checkoutOpen ? 'rehearsal' : 'preview';
  } else {
    const [metrics, orders, lowRows, storeMode] = await Promise.all([
      rows<Stats>(`SELECT
        (SELECT COUNT(*) FROM products WHERE status = 'published')::integer AS products,
        (SELECT COUNT(*) FROM orders WHERE payment_status = 'paid')::integer AS paid,
        (SELECT COUNT(*) FROM orders WHERE payment_status = 'paid' AND fulfillment_status IN ('unfulfilled','processing'))::integer AS to_ship,
        (SELECT COUNT(*) FROM inquiries WHERE NOT handled)::integer AS inquiries,
        COALESCE((SELECT SUM(total_kobo) FROM orders WHERE payment_status = 'paid'), 0)::bigint::integer AS revenue_kobo,
        COALESCE((SELECT SUM(total_kobo) FROM orders WHERE payment_status = 'paid' AND created_at >= now() - interval '7 days'), 0)::bigint::integer AS revenue_7d_kobo`),
      rows<Order>('SELECT * FROM orders ORDER BY created_at DESC LIMIT 5'),
      rows<LowStockRow>(`
        SELECT p.id, p.name, p.collection,
               COALESCE((SELECT SUM(v.stock) FROM variants v WHERE v.product_id = p.id AND v.active), 0)::integer AS stock
        FROM products p
        WHERE p.status = 'published'
          AND COALESCE((SELECT SUM(v.stock) FROM variants v WHERE v.product_id = p.id AND v.active), 0) <= 3
        ORDER BY stock ASC, p.name ASC LIMIT 12`),
      storefrontMode()
    ]);
    stats = metrics[0];
    latest = orders;
    lowStock = lowRows;
    mode = storeMode;
  }

  const [tryOnStats, tryOnConfig] = await Promise.all([tryOnMetrics(), tryOnSettings()]);
  const cacheRate = tryOnStats.totalJobs > 0 ? Math.round((tryOnStats.cacheHits / tryOnStats.totalJobs) * 100) : 0;

  return <>
    <StaffHeading title="Store overview" note={review ? 'Manage the sample collection, test checkout and recent orders.' : 'Manage the collection, checkout and orders.'}><Status value={mode} /></StaffHeading>
    <div className="metrics">
      <Link href="/admin/orders?status=paid"><span>{review ? 'Test revenue' : 'Total revenue'}</span><strong>{money(stats.revenue_kobo)}</strong></Link>
      <Link href="/admin/orders?status=paid"><span>Last 7 days</span><strong>{money(stats.revenue_7d_kobo)}</strong></Link>
      <Link href="/admin/orders?status=paid"><span>{review ? 'Paid test orders' : 'Paid orders'}</span><strong>{stats.paid}</strong></Link>
      <Link href="/admin/orders?status=paid"><span>To fulfil</span><strong>{stats.to_ship}</strong></Link>
      <Link href="/admin/products"><span>Published products</span><strong>{stats.products}</strong></Link>
      <Link href="/admin/products?filter=low"><span>Out / low stock</span><strong>{lowStock.length}</strong></Link>
      <Link href="/admin/settings"><span>Try-On previews</span><strong>{tryOnStats.totalJobs}</strong></Link>
      <Link href="/admin/settings"><span>Try-On → Bag</span><strong>{tryOnStats.bagConversions}</strong></Link>
    </div>

    <section className="staff-box">
      <div className="spread"><h2>AI Try-On Studio</h2><Link href="/admin/settings" className="underlined">Manage Try-On</Link></div>
      <p>Provider: <strong>{tryOnConfig.providerLabel}</strong> · Status: <strong>{tryOnConfig.aiEnabled ? 'Active' : 'Paused'}</strong> · Today: <strong>{tryOnStats.todayJobs}/{tryOnConfig.dailyLimit}</strong> · Per-visitor: <strong>{tryOnConfig.visitorLimit}/day</strong> · Est. credit left: <strong>${(tryOnConfig.remainingCents / 100).toFixed(2)}</strong> · Cache hit rate: <strong>{cacheRate}%</strong>{tryOnStats.avgLatencyMs !== null ? ` · Avg render: ${tryOnStats.avgLatencyMs} ms` : ''}.</p>
    </section>

    {lowStock.length > 0 && (
      <section className="staff-box">
        <div className="spread"><h2>Stock alerts ({lowStock.length})</h2><Link href="/admin/products?filter=low" className="underlined">View all in Catalogue</Link></div>
        <p>Published pieces with zero or low stock (≤ 3 units). Restock these before announcing a drop.</p>
        <div className="table-wrap"><table>
          <thead><tr><th>Product</th><th>Collection</th><th>Available</th></tr></thead>
          <tbody>
            {lowStock.slice(0, 8).map(item => (
              <tr key={item.id}>
                <td><Link className="underlined" href={'/admin/products/' + item.id}>{item.name}</Link></td>
                <td>{item.collection}</td>
                <td><span className={'status-pill ' + (item.stock === 0 ? 'status-failed' : 'status-review')}>{item.stock === 0 ? 'Out of stock' : `${item.stock} left`}</span></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
    )}

    <section className="staff-box"><div className="spread"><h2>Latest orders</h2><Link href="/admin/orders" className="underlined">All orders</Link></div>
      {latest.length ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Placed</th><th>Total</th><th>Payment</th></tr></thead><tbody>
        {latest.map(order => <tr key={order.id}><td><Link className="underlined" href={'/admin/orders/' + order.id}>{order.reference}</Link></td><td>{dateTime(order.created_at)}</td><td>{money(order.total_kobo)}</td><td><Status value={order.payment_status} /></td></tr>)}
      </tbody></table></div> : <p>Orders will appear here after checkout starts.</p>}
    </section>
  </>;
}
