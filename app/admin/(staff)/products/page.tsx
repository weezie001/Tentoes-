import { requireStaff } from '@/lib/auth';
import Link from 'next/link';
import { ProductForm, Result, StaffHeading, Status } from '@/components/staff';
import { rows } from '@/lib/db';
import { reviewStore } from '@/lib/review-store';
import { clientReview } from '@/lib/runtime';
import { money } from '@/lib/types';

export default async function StaffProducts({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  await requireStaff();
  const list = clientReview() ? (await reviewStore()).products.map(product => ({
    ...product, stock: product.variants.reduce((sum, option) => sum + (option.active ? option.available : 0), 0)
  })) : await rows<{id: string; name: string; collection: string; status: string; stock: number; price_kobo: number; image_url: string}>(`
    SELECT p.id,p.name,p.collection,p.status,p.price_kobo,p.image_url,
      COALESCE((SELECT SUM(stock) FROM variants WHERE product_id = p.id AND active),0)::integer AS stock
    FROM products p ORDER BY p.updated_at DESC`);
  return <><StaffHeading title="Catalogue" note="Publish products and manage size, colour and stock." /><Result value={(await searchParams).result} />
    <section className="staff-box"><h2>Products</h2>
      {list.length ? <div className="table-wrap"><table><thead><tr><th>Product</th><th>Price</th><th>Stock on hand</th><th>Status</th></tr></thead><tbody>
        {list.map(product => <tr key={product.id}><td><Link className="staff-product" href={'/admin/products/' + product.id}><img src={product.image_url} alt="" width="40" height="40" />{product.name}</Link></td><td>{money(product.price_kobo)}</td><td>{product.stock}</td><td><Status value={product.status} /></td></tr>)}
      </tbody></table></div> : <p>Add a product to begin.</p>}
    </section>
    <section className="staff-box"><h2>Add product</h2><ProductForm /></section>
  </>;
}
