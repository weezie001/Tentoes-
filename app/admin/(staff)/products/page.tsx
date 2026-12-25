import { requireStaff } from '@/lib/auth';
import Link from 'next/link';
import { ProductForm, Result, StaffHeading, Status } from '@/components/staff';
import { rows } from '@/lib/db';
import { reviewStore } from '@/lib/review-store';
import { clientReview } from '@/lib/runtime';
import { money } from '@/lib/types';
import { toggleProductFlag } from '../actions';

type ProductRow = {
  id: string;
  name: string;
  collection: string;
  status: string;
  stock: number;
  price_kobo: number;
  image_url: string;
  show_on_rack: boolean;
  rack_order: number;
  try_on_enabled: boolean;
};

export default async function StaffProducts({
  searchParams
}: {
  searchParams: Promise<{ result?: string; q?: string; collection?: string; filter?: string }>;
}) {
  await requireStaff();
  const params = await searchParams;
  const search = (params.q ?? '').trim().toLowerCase();
  const collectionFilter = params.collection ?? '';
  const featureFilter = params.filter ?? '';

  const all: ProductRow[] = clientReview()
    ? (await reviewStore()).products.map(product => ({
        id: product.id,
        name: product.name,
        collection: product.collection,
        status: product.status,
        stock: product.variants.reduce((sum, option) => sum + (option.active ? option.available : 0), 0),
        price_kobo: product.price_kobo,
        image_url: product.image_url,
        show_on_rack: product.show_on_rack ?? false,
        rack_order: product.rack_order ?? 100,
        try_on_enabled: product.try_on_enabled ?? false
      }))
    : await rows<ProductRow>(`
        SELECT p.id, p.name, p.collection, p.status, p.price_kobo, p.image_url,
               p.show_on_rack, p.rack_order, p.try_on_enabled,
               COALESCE((SELECT SUM(stock) FROM variants WHERE product_id = p.id AND active), 0)::integer AS stock
        FROM products p ORDER BY p.show_on_rack DESC, p.rack_order ASC, p.updated_at DESC`);

  const collections = Array.from(new Set(all.map(p => p.collection))).sort();
  const list = all.filter(product => {
    if (search && !product.name.toLowerCase().includes(search) && !product.collection.toLowerCase().includes(search)) return false;
    if (collectionFilter && product.collection !== collectionFilter) return false;
    if (featureFilter === 'rack' && !product.show_on_rack) return false;
    if (featureFilter === 'tryon' && !product.try_on_enabled) return false;
    if (featureFilter === 'low' && product.stock > 3) return false;
    if (featureFilter === 'draft' && product.status !== 'draft') return false;
    return true;
  });

  const rackCount = all.filter(p => p.show_on_rack).length;
  const tryOnCount = all.filter(p => p.try_on_enabled).length;
  const outCount = all.filter(p => p.status === 'published' && p.stock === 0).length;

  return <>
    <StaffHeading title="Catalogue" note={`${all.length} pieces · ${rackCount} on The Rack · ${tryOnCount} with AI Try-On · ${outCount} out of stock`} />
    <Result value={params.result} />
    <section className="staff-box">
      <div className="spread"><h2>Products</h2><small>{list.length} shown</small></div>
      <form className="order-filter">
        <label>Search<input name="q" defaultValue={params.q ?? ''} placeholder="Name or collection" maxLength={100} /></label>
        <label>Collection
          <select name="collection" defaultValue={collectionFilter}>
            <option value="">All collections</option>
            {collections.map(item => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>Filter
          <select name="filter" defaultValue={featureFilter}>
            <option value="">All pieces</option>
            <option value="rack">On The Rack</option>
            <option value="tryon">AI Try-On enabled</option>
            <option value="low">Low / Out of stock (≤ 3)</option>
            <option value="draft">Drafts only</option>
          </select>
        </label>
        <button className="button dark small">Apply</button>
      </form>
      {list.length ? <div className="table-wrap"><table>
        <thead>
          <tr><th>Product</th><th>Price</th><th>Stock</th><th>On Rack</th><th>AI Try-On</th><th>Status</th></tr>
        </thead>
        <tbody>
          {list.map(product => <tr key={product.id}>
            <td>
              <Link className="staff-product" href={'/admin/products/' + product.id}>
                <img src={product.image_url} alt="" width="40" height="40" />
                <span>{product.name}<br /><small>{product.collection}</small></span>
              </Link>
            </td>
            <td>{money(product.price_kobo)}</td>
            <td>
              <span className={'status-pill ' + (product.stock === 0 ? 'status-failed' : product.stock <= 3 ? 'status-review' : 'status-paid')}>
                {product.stock === 0 ? '0 · Out' : product.stock <= 3 ? `${product.stock} · Low` : product.stock}
              </span>
            </td>
            <td>
              <form action={toggleProductFlag}>
                <input type="hidden" name="id" value={product.id} />
                <input type="hidden" name="field" value="show_on_rack" />
                <input type="hidden" name="value" value={String(!product.show_on_rack)} />
                <button type="submit" className={'staff-toggle ' + (product.show_on_rack ? 'is-on' : '')}>
                  {product.show_on_rack ? `Yes (#${product.rack_order})` : 'Off'}
                </button>
              </form>
            </td>
            <td>
              <form action={toggleProductFlag}>
                <input type="hidden" name="id" value={product.id} />
                <input type="hidden" name="field" value="try_on_enabled" />
                <input type="hidden" name="value" value={String(!product.try_on_enabled)} />
                <button type="submit" className={'staff-toggle ' + (product.try_on_enabled ? 'is-on' : '')}>
                  {product.try_on_enabled ? 'On' : 'Off'}
                </button>
              </form>
            </td>
            <td>
              <form action={toggleProductFlag}>
                <input type="hidden" name="id" value={product.id} />
                <input type="hidden" name="field" value="published" />
                <input type="hidden" name="value" value={String(product.status !== 'published')} />
                <button type="submit" className="staff-status-btn"><Status value={product.status} /></button>
              </form>
            </td>
          </tr>)}
        </tbody>
      </table></div> : <p>No products match that filter.</p>}
    </section>
    <section className="staff-box"><h2>Add product</h2><ProductForm /></section>
  </>;
}
