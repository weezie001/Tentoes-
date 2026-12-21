'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '@/lib/types';
import { tryOnImage, tryOnPlacement } from '@/lib/try-on';

const samplePhoto = '/media/campaign/charcoal-portrait.webp';

export function TryOnStudio({ products, initialSlug }: { products: Product[]; initialSlug?: string }) {
  const [photo, setPhoto] = useState(samplePhoto);
  const [photoLabel, setPhotoLabel] = useState('Tentoes sample photo');
  const [collection, setCollection] = useState('All');
  const [selectedSlug, setSelectedSlug] = useState(products.find(product => product.slug === initialSlug)?.slug ?? products[0]?.slug ?? '');
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState(0);
  const [previewReady, setPreviewReady] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState('Choose a piece to begin.');
  const timer = useRef<number | null>(null);

  const selected = products.find(product => product.slug === selectedSlug) ?? products[0];
  const collections = useMemo(() => ['All', ...Array.from(new Set(products.map(product => product.collection)))], [products]);
  const visible = collection === 'All' ? products : products.filter(product => product.collection === collection);
  const placement = selected ? tryOnPlacement(selected.collection) : { top: 48, width: 70 };
  const garment = selected ? tryOnImage(selected) : null;
  const recommendations = useMemo(() => {
    if (!selected) return [];
    const sameCollection = products.filter(product => product.collection === selected.collection && product.slug !== selected.slug);
    return (sameCollection.length ? sameCollection : products.filter(product => product.slug !== selected.slug)).slice(0, 3);
  }, [products, selected]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  function chooseProduct(slug: string) {
    setSelectedSlug(slug);
    setScale(1);
    setOffset(0);
    setPreviewReady(false);
    setStatus('Piece selected. Create a preview when your photo is ready.');
  }

  function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatus('Please choose a JPG, PNG or WebP photo.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setStatus('That photo is over 8 MB. Choose a smaller image for a faster preview.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      setPhoto(reader.result);
      setPhotoLabel(file.name);
      setPreviewReady(false);
      setStatus('Photo loaded. Create a preview to map the piece.');
    };
    reader.readAsDataURL(file);
  }

  function createPreview() {
    if (!selected) return;
    if (timer.current) window.clearTimeout(timer.current);
    setProcessing(true);
    setStatus('Mapping the garment to your photo…');
    timer.current = window.setTimeout(() => {
      setProcessing(false);
      setPreviewReady(true);
      setStatus('Preview ready. Adjust the fit if you want to fine-tune it.');
    }, 700);
  }

  function saveLook() {
    if (!selected) return;
    try {
      const saved = JSON.parse(window.localStorage.getItem('tentoes.tryon.looks') ?? '[]') as { slug: string; savedAt: number }[];
      const next = [{ slug: selected.slug, savedAt: Date.now() }, ...saved.filter(item => item.slug !== selected.slug)].slice(0, 8);
      window.localStorage.setItem('tentoes.tryon.looks', JSON.stringify(next));
      setStatus('Look saved on this device.');
    } catch {
      setStatus('Your browser blocked local saving. You can still share the look.');
    }
  }

  async function shareLook() {
    if (!selected) return;
    const url = `${window.location.origin}/try-on?piece=${encodeURIComponent(selected.slug)}`;
    const text = `My Tentoes try-on look: ${selected.name}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Tentoes Try-On', text, url });
        setStatus('Look shared.');
        return;
      }
      await navigator.clipboard.writeText(url);
      setStatus('Try-on link copied.');
    } catch {
      setStatus('Sharing was cancelled.');
    }
  }

  if (!products.length) {
    return <div className="empty-state"><h2>The fitting room is waiting.</h2><p>Add a published product before opening Try-On Studio.</p></div>;
  }

  return <div className="try-on-studio">
    <div className="try-on-layout">
      <section className="try-on-stage-panel" aria-labelledby="try-on-preview-title">
        <div className="try-on-stage-heading">
          <div><p className="mini">Private in-browser preview</p><h2 id="try-on-preview-title">Your look</h2></div>
          <span className="try-on-status" data-ready={previewReady}>{processing ? 'Mapping' : previewReady ? 'Ready' : 'Standby'}</span>
        </div>
        <div className="try-on-stage" data-processing={processing}>
          <img className="try-on-person" src={photo} alt={photoLabel} />
          <div className="try-on-grid" aria-hidden="true" />
          {previewReady && selected && garment && <img
            className="try-on-garment"
            src={garment}
            alt=""
            style={{
              top: `${placement.top + offset}%`,
              width: `${placement.width * scale}%`
            }}
          />}
          {previewReady && selected && !garment && <div className="try-on-pending"><span>GARMENT CUTOUT NEXT</span><strong>{selected.name}</strong><small>Open the product page to view this piece while its fitting asset is prepared.</small></div>}
          <div className="try-on-stage-label"><span>{processing ? 'FITTING THE PIECE' : previewReady ? garment ? 'TENTOES / FIT PREVIEW' : 'PIECE PREVIEW' : 'UPLOAD A PHOTO'}</span><strong>{selected?.name}</strong></div>
        </div>
        <p className="try-on-status-copy" role="status" aria-live="polite">{status}</p>
        <div className="try-on-controls">
          <label>Fit scale <input type="range" min=".78" max="1.3" step=".01" value={scale} onChange={event => setScale(Number(event.target.value))} disabled={!previewReady} /></label>
          <label>Vertical position <input type="range" min="-12" max="12" step="1" value={offset} onChange={event => setOffset(Number(event.target.value))} disabled={!previewReady} /></label>
        </div>
        <div className="button-row try-on-actions">
          <button type="button" className="button light" onClick={createPreview} disabled={processing}>{processing ? 'Mapping…' : 'Create preview'}</button>
          <button type="button" className="button secondary" onClick={saveLook} disabled={!previewReady}>Save look</button>
          <button type="button" className="button secondary" onClick={shareLook} disabled={!previewReady}>Share</button>
        </div>
      </section>

      <aside className="try-on-controls-panel" aria-label="Try-On controls">
        <div className="try-on-step"><span>01</span><div><h3>Your photo</h3><p>Use a front-facing photo with your shoulders and legs visible. Your image stays in this browser.</p></div></div>
        <label className="try-on-upload button light"><span>{photo === samplePhoto ? 'Upload your photo' : 'Replace photo'}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} /></label>
        {photo !== samplePhoto && <button type="button" className="text-button" onClick={() => { setPhoto(samplePhoto); setPhotoLabel('Tentoes sample photo'); setPreviewReady(false); setStatus('Sample photo restored.'); }}>Use sample photo</button>}

        <div className="try-on-step"><span>02</span><div><h3>Choose a piece</h3><p>Try a graphic, layer, set or accessory from the current collection.</p></div></div>
        <div className="filters try-on-categories" aria-label="Filter try-on pieces">{collections.map(item => <button type="button" key={item} aria-pressed={item === collection} onClick={() => setCollection(item)}>{item}</button>)}</div>
        <div className="try-on-product-list">
          {visible.map(product => <button type="button" className="try-on-product" key={product.id} aria-pressed={product.slug === selected?.slug} onClick={() => chooseProduct(product.slug)}>
            <span className="try-on-product-image"><img src={product.image_url} alt="" loading="lazy" /></span>
            <span><strong>{product.name}</strong><small>{tryOnImage(product) ? 'Fitting preview ready' : product.collection}</small></span>
          </button>)}
        </div>
        <div className="try-on-step"><span>03</span><div><h3>Complete the look</h3><p>When the fit feels right, open the product page and continue through the rehearsal checkout.</p></div></div>
        {selected && <Link className="button red block" href={'/shop/' + selected.slug}>View {selected.name}</Link>}
      </aside>
    </div>

    {recommendations.length > 0 && <section className="try-on-recommendations" aria-labelledby="recommendations-title">
      <div className="section-heading"><div><p className="mini">AI-assisted edit</p><h2 id="recommendations-title">Try the rest of the look</h2></div><p>Pieces from the same Tentoes world.</p></div>
      <div className="try-on-recommendation-grid">{recommendations.map(product => <button type="button" key={product.id} onClick={() => chooseProduct(product.slug)}><img src={product.image_url} alt="" loading="lazy" /><span>{product.name}</span></button>)}</div>
    </section>}
  </div>;
}
