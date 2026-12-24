import { requireStaff } from '@/lib/auth';
import { Result, StaffHeading, Status } from '@/components/staff';
import { storefrontMode } from '@/lib/catalogue';
import { rows } from '@/lib/db';
import { reviewStore } from '@/lib/review-store';
import { clientReview, paymentMode } from '@/lib/runtime';
import { tryOnMetrics, tryOnSettings } from '@/lib/tryon-jobs';
import type { DeliveryZone } from '@/lib/types';
import { saveSales, saveTryOnSettings, saveZone } from '../actions';

function ZoneForm({ zone }: { zone?: DeliveryZone & { active: boolean } }) {
  return <form action={saveZone} className="variant-form">
    {zone && <input name="id" type="hidden" value={zone.id} />}
    <label>Area<input name="name" maxLength={90} required defaultValue={zone?.name} placeholder="Lagos Mainland" /></label>
    <label>Fee in naira<input name="fee" type="number" required min="0" max="100000" defaultValue={zone ? zone.fee_kobo / 100 : undefined} /></label>
    <label>Delivery estimate<input name="estimate" maxLength={90} required defaultValue={zone?.estimate} placeholder="2–4 business days" /></label>
    <label className="checkbox"><input name="active" type="checkbox" defaultChecked={zone?.active ?? true} /> Active</label>
    <button className="button dark small">{zone ? 'Save area' : 'Add area'}</button>
  </form>;
}

export default async function StaffSettings({ searchParams }: { searchParams: Promise<{result?: string}> }) {
  await requireStaff();
  const sample = clientReview() ? await reviewStore() : null;
  const [[zones, mode], tryOn, metrics] = await Promise.all([
    sample
      ? Promise.resolve([sample.deliveryZones, sample.checkoutOpen ? 'rehearsal' : 'preview'] as const)
      : Promise.all([rows<DeliveryZone & { active: boolean }>('SELECT * FROM delivery_zones ORDER BY name'), storefrontMode()]),
    tryOnSettings(),
    tryOnMetrics()
  ]);
  return <><StaffHeading title="Delivery and sales" /><Result value={(await searchParams).result} />
    <section className="staff-box"><div className="spread"><h2>{sample ? 'Test checkout' : 'Sales mode'}</h2><Status value={mode} /></div>
      <p>{sample ? 'Closing checkout lets visitors browse published pieces and pauses new test orders.' : 'With checkout closed, visitors can browse published pieces and the campaign archive. Open checkout after products, stock, delivery areas and payment are ready.'}</p>
      {!sample && !paymentMode() && <p className="notice">A Paystack key matching this environment is required to open checkout.</p>}
      <form action={saveSales} className="form-sheet staff-form"><label className="checkbox"><input name="sales" type="checkbox" defaultChecked={mode !== 'preview'} /> Open checkout</label><button className="button dark">Save sales mode</button></form>
    </section>
    <section className="staff-box"><div className="spread"><h2>AI Try-On Studio</h2><Status value={tryOn.aiEnabled ? (tryOn.liveAi ? 'live' : 'rehearsal') : 'draft'} /></div>
      <p>Active provider: <strong>{tryOn.providerLabel}</strong>. Today&rsquo;s fresh renders: <strong>{metrics.todayJobs} / {tryOn.dailyLimit}</strong> ({metrics.cacheHits} instant cache hits, {metrics.bagConversions} bag adds).</p>
      {!tryOn.liveAi && <p className="notice">Set <code>GEMINI_API_KEY</code> (recommended), <code>OPENAI_API_KEY</code>, <code>FASHN_API_KEY</code>, or <code>FAL_KEY</code> in Worker secrets to enable live size-aware AI image generation.</p>}
      <form action={saveTryOnSettings} className="form-sheet staff-form">
        <label className="checkbox"><input name="try_on_ai_enabled" type="checkbox" defaultChecked={tryOn.aiEnabled} /> Enable AI Try-On Studio</label>
        <label>Daily generation cap <small>Global limit for non-cached renders per UTC day</small><input name="try_on_daily_limit" type="number" min="0" max="100000" required defaultValue={tryOn.dailyLimit} /></label>
        <button className="button dark">Save Try-On settings</button>
      </form>
    </section>
    <section className="staff-box"><h2>Delivery areas</h2>
      {zones.map(zone => <ZoneForm key={zone.id} zone={zone} />)}<h3>Add delivery area</h3><ZoneForm />
    </section>
  </>;
}
