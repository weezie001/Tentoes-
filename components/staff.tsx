import Link from 'next/link';
import { archive } from '@/lib/editorial';
import { tryOnFabricLabel, tryOnSlotLabel } from '@/lib/try-on';
import { tryOnFabrics, tryOnFits, tryOnSlots, type Product } from '@/lib/types';
import { saveProduct } from '@/app/admin/(staff)/actions';

export function StaffHeading({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) {
  return <header className="staff-heading"><div><h1>{title}</h1>{note && <p>{note}</p>}</div>{children}</header>;
}

export function Result({ value }: { value?: string }) {
  if (!value) return null;
  return <p className={'notice ' + (value === 'saved' ? 'good' : '')} role={value === 'saved' ? 'status' : 'alert'}>{value === 'saved' ? 'Changes saved.' : value.slice(0, 240)}</p>;
}

export function dateTime(date: Date) {
  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(date);
}

const labels: Record<string, string> = {
  preview: 'Collection preview', rehearsal: 'Test checkout open', demo: 'Rehearsal', test: 'Paystack test', live: 'Live',
  paid: 'Paid', pending: 'Pending', failed: 'Failed', review: 'Review required', refunded: 'Refunded',
  unfulfilled: 'Awaiting fulfilment', processing: 'Processing', dispatched: 'Dispatched', delivered: 'Delivered',
  published: 'Published', draft: 'Draft'
};

export function Status({ value }: { value: string }) {
  return <span className={'status-pill status-' + value}>{labels[value] ?? value}</span>;
}

export function ProductForm({ product }: { product?: Omit<Product, 'variants'> & { status: string } }) {
  return <form action={saveProduct} className="form-sheet staff-form">
    {product && <input type="hidden" name="id" value={product.id} />}
    <div className="field-pair">
      <label>Product name<input name="name" maxLength={100} required defaultValue={product?.name} /></label>
      <label>Product URL slug<input name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={90} required placeholder="dove-graphic-tee" defaultValue={product?.slug} /></label>
    </div>
    <label>Description<textarea name="description" rows={4} maxLength={2400} required defaultValue={product?.description} /></label>
    <div className="field-pair">
      <label>Collection<input name="collection" maxLength={80} required defaultValue={product?.collection ?? 'Project Worldwide'} /></label>
      <label>Price in naira<input name="price" type="number" min="1" max="1000000" required defaultValue={product ? product.price_kobo / 100 : undefined} /></label>
    </div>
    {product && <div className="staff-preview"><img src={product.image_url} alt={product.image_alt} width="80" height="80" /><Link href={'/shop/' + product.slug}>Open product page</Link></div>}
    <label>Upload a photo <small>JPEG, PNG or WebP up to 4 MB</small><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
    <label>Or use a campaign image<select name="archive"><option value="">{product ? 'Keep current image' : 'Select an image'}</option>{archive.map(piece => <option value={piece.image} key={piece.id}>{piece.name}</option>)}</select></label>
    <label>Image description<input name="alt" required maxLength={180} defaultValue={product?.image_alt} placeholder="Describe the product for screen readers" /></label>
    <fieldset className="staff-box">
      <legend>Homepage &amp; Shop Rack</legend>
      <label className="checkbox"><input name="show_on_rack" type="checkbox" defaultChecked={product?.show_on_rack ?? false} /> Feature on The Rack</label>
      <label>Rack display order <small>Lower numbers appear first on the hanging rail (e.g. 10, 20, 30)</small><input name="rack_order" type="number" min="0" max="9999" defaultValue={product?.rack_order ?? 100} /></label>
    </fieldset>
    <fieldset className="staff-box">
      <legend>AI Try-On settings</legend>
      <label className="checkbox"><input name="try_on_enabled" type="checkbox" defaultChecked={product ? (product.try_on_enabled ?? false) : false} /> Show embedded AI Try-On on this product page</label>
      <div className="field-pair">
        <label>Garment slot
          <select name="try_on_slot" defaultValue={product?.try_on_slot ?? 'upper_body'}>
            {tryOnSlots.map(slot => <option key={slot} value={slot}>{tryOnSlotLabel(slot)}</option>)}
          </select>
        </label>
        <label>Fit profile
          <select name="try_on_fit" defaultValue={product?.try_on_fit ?? 'regular'}>
            {tryOnFits.map(fit => <option key={fit} value={fit}>{fit}</option>)}
          </select>
        </label>
      </div>
      <label>Fabric / material depth
        <select name="try_on_fabric" defaultValue={product?.try_on_fabric ?? ''}>
          <option value="">Auto-detect from product description</option>
          {tryOnFabrics.map(fabric => <option key={fabric} value={fabric}>{tryOnFabricLabel(fabric)}</option>)}
        </select>
      </label>
      {product?.try_on_garment_url && <p><small>Dedicated try-on asset: {product.try_on_garment_url}</small></p>}
      <label>Optional flat-lay / cutout photo <small>Leave blank to use main product image</small><input name="try_on_photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
    </fieldset>
    <label className="checkbox"><input name="published" type="checkbox" defaultChecked={product?.status === 'published'} /> Publish in collection</label>
    <button className="button dark" type="submit">{product ? 'Save product' : 'Create product'}</button>
  </form>;
}
