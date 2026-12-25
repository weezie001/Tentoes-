import { requireStaff } from '@/lib/auth';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductForm, Result, StaffHeading, Status } from '@/components/staff';
import { rows } from '@/lib/db';
import { reviewStore } from '@/lib/review-store';
import { clientReview } from '@/lib/runtime';
import type { Product } from '@/lib/types';
import { addGalleryPhoto, deleteProduct, deleteVariant, removeGalleryPhoto, saveVariant } from '../../actions';

type Option = { id: string; size: string; colour: string; stock: number; held: number; active: boolean };
function VariantForm({ product, option }: { product: string; option?: Option }) {
  return <div className="variant-row">
    <form action={saveVariant} className="variant-form">
      <input type="hidden" name="product" value={product} />
      {option && <input type="hidden" name="id" value={option.id} />}
      <label>Size<input name="size" required maxLength={24} defaultValue={option?.size} placeholder="M" /></label>
      <label>Colour<input name="colour" required maxLength={40} defaultValue={option?.colour} placeholder="Black" /></label>
      <label>Stock on hand<input type="number" min="0" max="100000" required name="stock" defaultValue={option?.stock ?? 0} /></label>
      {option && <p className="stock-count"><strong>{option.stock - option.held}</strong> available<br />{option.held} reserved</p>}
      <label className="checkbox"><input name="active" type="checkbox" defaultChecked={option?.active ?? true} /> Active</label>
      <button className="button dark small" type="submit">{option ? 'Save option' : 'Add option'}</button>
    </form>
    {option && <form action={deleteVariant} className="variant-delete">
      <input type="hidden" name="product" value={product} />
      <input type="hidden" name="id" value={option.id} />
      <button className="text-button" type="submit">Remove</button>
    </form>}
  </div>;
}

export default async function StaffProduct({ params, searchParams }: { params: Promise<{id: string}>; searchParams: Promise<{result?: string}> }) {
  await requireStaff();
  const { id } = await params;
  if (!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/.test(id)) notFound();
  const review = clientReview();
  const sample = review ? (await reviewStore()).products.find(product => product.id === id) : null;
  const product = review ? sample : (await rows<Omit<Product, 'variants'> & { status: string }>('SELECT * FROM products WHERE id = $1', [id]))[0];
  if (!product) notFound();
  const gallery = product.gallery_urls ?? [];
  const variants = sample ? sample.variants.map(option => ({ ...option, stock: option.available, held: 0 })) : await rows<Option>(`SELECT v.*, COALESCE((
    SELECT SUM(i.quantity) FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE i.variant_id = v.id AND o.payment_status = 'pending' AND o.reservation_until > now()
  ),0)::integer AS held FROM variants v WHERE product_id = $1 ORDER BY colour, array_position(ARRAY['XS','S','M','L','XL','XXL'],size) NULLS LAST,size`, [id]);

  return <>
    <Link href="/admin/products" className="underlined">All products</Link>
    <StaffHeading title={product.name}><Status value={product.status} /></StaffHeading>
    <Result value={(await searchParams).result} />

    <section className="staff-box"><h2>Product details</h2><ProductForm product={product} /></section>

    <section className="staff-box">
      <h2>Product gallery (front, back &amp; detail photos)</h2>
      <p>Additional angles shown beneath the main photo on the product page (up to 8 extra photos).</p>
      {gallery.length > 0 ? <div className="staff-gallery-grid">
        {gallery.map(url => <figure key={url} className="staff-gallery-card">
          <img src={url} alt="" width="120" height="120" />
          <form action={removeGalleryPhoto}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="url" value={url} />
            <button className="text-button" type="submit">Remove</button>
          </form>
        </figure>)}
      </div> : <p><small>No extra gallery photos yet — upload a back print or close-up detail shot below.</small></p>}
      <form action={addGalleryPhoto} className="form-sheet staff-form">
        <input type="hidden" name="id" value={id} />
        <label>Add gallery photo <small>JPEG, PNG or WebP up to 4 MB</small><input name="gallery_photo" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        <button className="button dark small" type="submit">Upload gallery photo</button>
      </form>
    </section>

    <section className="staff-box">
      <h2>Sizes and stock</h2>
      <p>{review ? 'Test payments leave the sample stock in place.' : 'Stock on hand includes quantities reserved for shoppers at checkout.'}</p>
      {variants.map(option => <VariantForm key={option.id} product={id} option={option} />)}
      <h3>New option</h3>
      <VariantForm product={id} />
    </section>

    <section className="staff-box staff-danger">
      <h2>Delete product</h2>
      <p>Permanently removes this product if it has no past orders. Products with orders can be set to <strong>Draft</strong> instead.</p>
      <form action={deleteProduct}>
        <input type="hidden" name="id" value={id} />
        <button className="button secondary small" type="submit">Delete {product.name}</button>
      </form>
    </section>
  </>;
}
