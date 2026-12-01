import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import { clientReview, localDemo } from '@/lib/runtime';
import { logout } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Store admin', robots: { index: false, follow: false } };

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  await requireStaff();
  const review = clientReview();
  return <div className="staff-app">
    <aside className="staff-nav">
      <Link href="/admin" className="wordmark"><img src="/media/footprint.png" alt="" width="41" height="45" /><span>Ten Toes<span>Store admin</span></span></Link>
      {localDemo() && <p className="mini">Local rehearsal</p>}
      {review && <p className="mini">Client review · sample data</p>}
      <nav aria-label="Staff">
        <Link href="/admin">Overview</Link><Link href="/admin/products">Catalogue</Link><Link href="/admin/orders">Orders</Link><Link href="/admin/settings">Delivery and sales</Link>
        {!review && <Link href="/admin/inquiries">Inquiries</Link>}
      </nav>
      <Link className="underlined" href="/">View storefront</Link>
      <form action={logout}><button className="text-button" type="submit">Sign out</button></form>
    </aside>
    <main id="staff-main" className="staff-main">{children}</main>
  </div>;
}
