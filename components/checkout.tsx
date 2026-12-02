'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { DeliveryZone, QuoteLine, StoreMode } from '@/lib/types';
import { bagSnapshot, saveBag, useBag } from './bag';
import { DisplayPrice, NairaCharge } from './store-currency';

type Quote = { lines: QuoteLine[]; subtotal: number; total: number | null; delivery: DeliveryZone | null; canCheckout: boolean };
type Attempt = { orderId: string; url: string; expires: number };
const attemptKey = 'tentoes-ongoing-order-v1';
const reviewDetails = { name: 'Review Buyer', email: 'review@example.com', phone: '08000000000', address: '10 Sample Street', city: 'Lagos' };

function readAttempt(): Attempt | null {
  try {
    const entry = JSON.parse(sessionStorage.getItem(attemptKey) ?? 'null') as Attempt | null;
    if (!entry || typeof entry.url !== 'string' || typeof entry.orderId !== 'string' || entry.expires <= Date.now()) return null;
    if (!/^\/(checkout\/rehearsal\/|orders\/)|^https:\/\/checkout\.paystack\.com\//.test(entry.url)) return null;
    return entry;
  } catch { return null; }
}

async function request<T>(route: string, payload: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Please try again.');
  return result as T;
}

function useQuote(rawBag: string, zoneId: string) {
  const key = rawBag + ':' + zoneId;
  const [result, setResult] = useState<{ key: string; quote: Quote | null; error: string } | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (rawBag === '[]') return;
    const controller = new AbortController();
    request<Quote>('/api/quote', { items: JSON.parse(rawBag), zoneId: zoneId || null }, controller.signal).then(
      quote => setResult({ key, quote, error: '' }),
      (error: Error) => { if (!controller.signal.aborted) setResult({ key, quote: null, error: error.message }); }
    );
    return () => controller.abort();
  }, [key, rawBag, zoneId, revision]);
  return {
    quote: result?.key === key ? result.quote : null,
    error: result?.key === key ? result.error : '',
    reload: () => { setResult(null); setRevision(value => value + 1); }
  };
}

export function BagContents() {
  const items = useBag();
  const [storageError, setStorageError] = useState(false);
  const { quote, error, reload } = useQuote(JSON.stringify(items), '');
  function change(variantId: string, quantity: number) {
    try {
      saveBag(quantity ? items.map(item => item.variantId === variantId ? { ...item, quantity } : item) : items.filter(item => item.variantId !== variantId));
    } catch { setStorageError(true); }
  }
  if (!items.length) return <div className="empty-state"><h2>Your bag is empty.</h2><Link className="button dark" href="/shop">Browse the collection</Link></div>;
  if (!quote) return error ? <div className="notice" role="alert">{error} <button className="text-button" onClick={reload}>Retry</button></div> : <p role="status">Checking your bag…</p>;
  return <div className="order-layout">
    <div>{quote.lines.map(line => <article className="bag-row" key={line.variantId}>
      <div className="bag-image">{line.image && <img src={line.image} alt="" width="90" height="90" />}</div>
      <div>
        {line.slug ? <Link className="underlined" href={'/shop/' + line.slug}>{line.name}</Link> : <strong>{line.name}</strong>}
        <p>{[line.colour,line.size].filter(Boolean).join(' · ')}</p>
        {line.problem && <p role="alert">{line.problem}</p>}
        <div className="quantity-control">
          <button type="button" onClick={() => change(line.variantId, line.quantity - 1)} aria-label={'Decrease quantity of ' + line.name}>−</button>
          <span aria-label="Quantity">{line.quantity}</span>
          <button type="button" disabled={line.quantity >= Math.min(line.available, 10)} onClick={() => change(line.variantId, line.quantity + 1)} aria-label={'Increase quantity of ' + line.name}>+</button>
          <button className="text-button" type="button" onClick={() => change(line.variantId, 0)}>Remove</button>
        </div>
      </div>
      <strong>{line.price ? <DisplayPrice kobo={line.price * line.quantity} /> : '—'}</strong>
    </article>)}</div>
    <aside className="order-summary"><h2>Bag summary</h2><div className="spread"><span>Subtotal</span><strong><DisplayPrice kobo={quote.subtotal} /></strong></div><p>Delivery is calculated at checkout.</p>
      {storageError && <p className="notice" role="alert">Your browser blocked bag storage.</p>}
      {quote.canCheckout ? <Link className="button red block" href="/checkout">Continue to checkout</Link> : <p className="notice">Checkout is unavailable. Review your items or check when sales open.</p>}
      <Link href="/shop" className="underlined">Continue browsing</Link>
    </aside>
  </div>;
}

export function CheckoutForm({ zones, mode, sampleDetails = false }: { zones: DeliveryZone[]; mode: StoreMode; sampleDetails?: boolean }) {
  const items = useBag();
  const [zoneId, setZone] = useState('');
  const [pending, setPending] = useState<Attempt | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const checkoutId = useRef<{ id: string; fingerprint: string } | null>(null);
  const data = useQuote(JSON.stringify(items), zoneId);
  const { quote } = data;
  const details = sampleDetails ? reviewDetails : undefined;
  useEffect(() => { setPending(readAttempt()); }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quote?.canCheckout || !quote.total || busy) return;
    setError('');
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const payload = { ...Object.fromEntries(form), items, total: quote.total };
    const fingerprint = JSON.stringify(payload);
    if (!checkoutId.current || checkoutId.current.fingerprint !== fingerprint) {
      checkoutId.current = { id: crypto.randomUUID(), fingerprint };
    }
    try {
      const result = await request<Omit<Attempt, 'expires'>>('/api/checkout', { ...payload, requestId: checkoutId.current.id });
      try { sessionStorage.setItem(attemptKey, JSON.stringify({ ...result, expires: Date.now() + 19 * 60 * 1000 })); } catch { /* payment can continue without a saved session */ }
      window.location.assign(result.url);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not open checkout.');
      data.reload();
      setBusy(false);
    }
  }

  if (mode === 'preview') return <div className="empty-state"><h2>Sales open soon.</h2><Link className="button dark" href="/shop">Preview the collection</Link></div>;
  if (!items.length) return <div className="empty-state"><h2>Your bag is empty.</h2><Link className="button dark" href="/shop">Browse the collection</Link></div>;
  return <div className="order-layout">
    <form className="form-sheet" id="checkout-form" onSubmit={submit}>
      {pending && <section className="notice"><p>Your last checkout may still be open.</p><div className="button-row"><a className="button dark small" href={pending.url}>Resume payment</a><button type="button" className="text-button" onClick={() => { sessionStorage.removeItem(attemptKey); setPending(null); }}>Dismiss</button></div></section>}
      <h2>Contact and delivery</h2>
      {sampleDetails && <p className="notice">Use these sample delivery details to try checkout. Select an area to see the delivery fee.</p>}
      <label>Full name<input required name="name" autoComplete={sampleDetails ? 'off' : 'name'} defaultValue={details?.name} maxLength={120} /></label>
      <div className="field-pair"><label>Email<input required name="email" type="email" autoComplete={sampleDetails ? 'off' : 'email'} defaultValue={details?.email} maxLength={200} /></label>
      <label>Phone<input required name="phone" type="tel" autoComplete={sampleDetails ? 'off' : 'tel'} defaultValue={details?.phone} minLength={7} maxLength={25} /></label></div>
      <label>Delivery area<select name="zoneId" value={zoneId} onChange={event => { setZone(event.target.value); setError(''); }} required>
        <option value="">Select an area</option>{zones.map(zone => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
      </select></label>
      <label>Street address<input name="address" autoComplete={sampleDetails ? 'off' : 'street-address'} defaultValue={details?.address} required maxLength={240} minLength={5} /></label>
      <label>City or town<input name="city" autoComplete={sampleDetails ? 'off' : 'address-level2'} defaultValue={details?.city} maxLength={100} required /></label>
      {!zones.length && <p className="notice">Delivery is currently unavailable. <Link className="underlined" href="/contact">Contact Tentoes</Link>.</p>}
      {quote?.delivery && <p>Estimated delivery: {quote.delivery.estimate}.</p>}
      {(data.error || error || quote?.lines.some(line => line.problem)) && <div className="notice" role="alert">{error || data.error || 'An item is no longer available in that quantity.'} <Link href="/bag" className="underlined">Review bag</Link></div>}
      <button className="button red block" disabled={!quote?.canCheckout || !quote.total || busy || !!pending}>
        {busy ? 'Opening checkout…' : mode === 'rehearsal' ? 'Continue to test payment' : 'Continue to Paystack'}
      </button>
      <p className="fine-print">{sampleDetails ? 'The test order saves your sample items and total. The contact and address fields are discarded.' : 'By continuing, you share your details so Tentoes can fulfil the order.'} <Link className="underlined" href="/privacy">Privacy</Link></p>
    </form>
    <aside className="order-summary"><h2>Order summary</h2>
      {quote ? <>
        {quote.lines.map(line => <div key={line.variantId} className="spread summary-item"><span>{line.quantity} × {line.name}<small>{[line.colour,line.size].filter(Boolean).join(' · ')}</small></span><strong><DisplayPrice kobo={line.price * line.quantity} /></strong></div>)}
        <hr /><p className="spread"><span>Subtotal</span><span><DisplayPrice kobo={quote.subtotal} /></span></p>
        <p className="spread"><span>Delivery</span><span>{quote.delivery ? <DisplayPrice kobo={quote.delivery.fee_kobo} /> : 'Select a delivery area'}</span></p>
        <p className="spread total"><strong>Total</strong><strong>{quote.total === null ? '—' : <DisplayPrice kobo={quote.total} />}</strong></p>
        {quote.total !== null && <NairaCharge kobo={quote.total} rehearsal={mode === 'rehearsal'} />}
      </> : <p role="status">{data.error || 'Checking order totals…'}</p>}
    </aside>
  </div>;
}

export function SettleBag({ orderId, paid, items }: { orderId: string; paid: boolean; items: { variant_id: string; quantity: number }[] }) {
  useEffect(() => {
    try {
      const attempt = readAttempt();
      if (!attempt || attempt.orderId !== orderId) return;
      sessionStorage.removeItem(attemptKey);
      if (!paid) return;
      const remaining = bagSnapshot().flatMap(item => {
        const quantity = item.quantity - (items.find(purchase => purchase.variant_id === item.variantId)?.quantity ?? 0);
        return quantity > 0 ? [{ ...item, quantity }] : [];
      });
      saveBag(remaining);
    } catch { /* closing a checkout does not depend on storage permissions */ }
  }, [orderId, paid, items]);
  return null;
}
