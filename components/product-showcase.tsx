'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bagSnapshot, saveBag } from '@/components/bag';
import { DisplayPrice } from '@/components/store-currency';
import { TryOnSilhouette } from '@/components/try-on-silhouette';
import { waitlist } from '@/lib/editorial';
import { describeSizeFit, resolveTryOn, suggestSize, tryOnSlotLabel, type SizePreference } from '@/lib/try-on';
import { tryOnBuilds, type Product, type StoreMode, type TryOnBuild, type TryOnJobStatus, type TryOnProviderId, type TryOnSlot } from '@/lib/types';

const samplePhoto = '/media/campaign/charcoal-portrait.webp';

type TryOnJobResponse = {
  id: string;
  status: TryOnJobStatus;
  productSlug: string;
  colour: string | null;
  size: string | null;
  heightCm: number | null;
  build: TryOnBuild | null;
  fitSummary: string;
  slot: TryOnSlot;
  provider: TryOnProviderId;
  liveAi: boolean;
  cacheHit: boolean;
  resultUrl: string | null;
  error: string | null;
  latencyMs: number | null;
  expiresAt: string;
};

type PhotoCheck = {
  width: number;
  height: number;
  kb: number;
  lighting: 'good' | 'dim' | 'bright';
  warnings: string[];
};

type SavedSizeLook = {
  id: string;
  size: string;
  colour: string;
  previewDataUrl: string;
};

type Props = {
  product: Product;
  mode: StoreMode;
  aiEnabled: boolean;
  liveAi: boolean;
  providerLabel: string;
  visitorRemaining?: number;
  visitorLimit?: number;
  initialTryOn?: boolean;
};

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load.'));
    img.src = src;
  });
}

async function preprocessUpload(file: File, slot: TryOnSlot): Promise<{ blob: Blob; dataUrl: string; check: PhotoCheck }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const maxEdge = 1280;
    const ratio = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * ratio));
    const height = Math.max(1, Math.round(img.naturalHeight * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const sample = document.createElement('canvas');
    sample.width = 48;
    sample.height = 48;
    const sctx = sample.getContext('2d');
    let avgLum = 128;
    if (sctx) {
      sctx.drawImage(canvas, 0, 0, 48, 48);
      const pixels = sctx.getImageData(0, 0, 48, 48).data;
      let total = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        total += 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
      }
      avgLum = total / (pixels.length / 4);
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(result => (result ? resolve(result) : reject(new Error('Could not encode image.'))), 'image/jpeg', 0.9);
    });
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const warnings: string[] = [];
    const portrait = height >= width * 0.9;
    if (img.naturalWidth < 420 || img.naturalHeight < 420) {
      warnings.push('Low resolution photo — a sharper shot keeps garment details crisp.');
    }
    if ((slot === 'lower_body' || slot === 'full_body') && !portrait) {
      warnings.push('Use a vertical full-body photo so length and fit match your selected size.');
    }
    const lighting: PhotoCheck['lighting'] = avgLum < 52 ? 'dim' : avgLum > 228 ? 'bright' : 'good';
    if (lighting === 'dim') warnings.push('Photo looks dark — brighter front lighting gives realistic drape.');
    if (lighting === 'bright') warnings.push('Photo looks overexposed — softer lighting preserves colour.');

    return {
      blob,
      dataUrl,
      check: { width, height, kb: Math.max(1, Math.round(blob.size / 1024)), lighting, warnings }
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ProductShowcase({
  product, mode, aiEnabled, liveAi, providerLabel,
  visitorRemaining = 4, visitorLimit = 4, initialTryOn = false
}: Props) {
  const resolved = useMemo(() => resolveTryOn(product), [product]);
  const canTryOn = resolved.enabled && aiEnabled;

  const colours = useMemo(() => Array.from(new Set(product.variants.map(v => v.colour))), [product.variants]);
  const [colour, setColour] = useState(colours[0] ?? '');
  const colourVariants = useMemo(
    () => product.variants.filter(v => v.colour === colour),
    [product.variants, colour]
  );
  const sizes = useMemo(() => Array.from(new Set(colourVariants.map(v => v.size))), [colourVariants]);
  const defaultSize = useMemo(
    () => colourVariants.find(v => v.available > 0)?.size ?? sizes[0] ?? 'M',
    [colourVariants, sizes]
  );
  const [selectedSize, setSelectedSize] = useState(defaultSize);
  const activeSize = sizes.includes(selectedSize) ? selectedSize : defaultSize;
  const activeVariant = colourVariants.find(v => v.size === activeSize) ?? null;

  const [view, setView] = useState<'product' | 'tryon'>(canTryOn && initialTryOn ? 'tryon' : 'product');
  const gallery = useMemo(() => {
    const list = [product.image_url, ...(product.gallery_urls ?? [])].filter(Boolean);
    return Array.from(new Set(list));
  }, [product.image_url, product.gallery_urls]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const currentProductImage = gallery[activePhotoIndex] ?? product.image_url;
  const [heightCm, setHeightCm] = useState(176);
  const [build, setBuild] = useState<TryOnBuild>('regular');
  const [fitPref, setFitPref] = useState<SizePreference>('relaxed');

  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [usingSample, setUsingSample] = useState(false);
  const [photoLabel, setPhotoLabel] = useState('');
  const [photoCheck, setPhotoCheck] = useState<PhotoCheck | null>(null);
  const [showGuideOverlay, setShowGuideOverlay] = useState(true);
  const [consent, setConsent] = useState(false);

  const [job, setJob] = useState<TryOnJobResponse | null>(null);
  const [processing, setProcessing] = useState(false);
  const [tryOnStatus, setTryOnStatus] = useState(
    `Follow the ${resolved.guide.title.toLowerCase()} silhouette to try Size ${activeSize}.`
  );
  const [holdingOriginal, setHoldingOriginal] = useState(false);
  const [remainingToday, setRemainingToday] = useState(visitorRemaining);
  const [savedSizes, setSavedSizes] = useState<SavedSizeLook[]>([]);

  const [bagMessage, setBagMessage] = useState('');
  const [bagAdded, setBagAdded] = useState(false);

  const pollAbortRef = useRef(0);

  const sizeHint = useMemo(() => suggestSize(colourVariants, heightCm, fitPref, build), [colourVariants, heightCm, fitPref, build]);
  const fitProfile = useMemo(
    () => describeSizeFit(resolved.slot, resolved.fit, activeSize, heightCm, build, product.name),
    [resolved.slot, resolved.fit, activeSize, heightCm, build, product.name]
  );

  const previewReady = job?.status === 'ready' && (job.size ?? activeSize) === activeSize;
  const liveResultUrl = previewReady && job?.liveAi && job.resultUrl ? job.resultUrl : null;
  const hasStock = product.variants.some(v => v.available > 0);

  useEffect(() => () => {
    pollAbortRef.current += 1;
  }, []);

  function chooseSize(size: string) {
    setSelectedSize(size);
    setBagMessage('');
    setBagAdded(false);
    setHoldingOriginal(false);
    if (job && job.size !== size) {
      setJob(null);
      setTryOnStatus(`Switched to Size ${size}. Generate again to preview Size ${size} on your photo.`);
    }
  }

  async function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setTryOnStatus('Please choose a JPG, PNG or WebP photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setTryOnStatus('That photo is over 10 MB. Choose a smaller image.');
      return;
    }
    setView('tryon');
    setTryOnStatus('Optimising photo and stripping EXIF metadata…');
    try {
      const processed = await preprocessUpload(file, resolved.slot);
      pollAbortRef.current += 1;
      setPhoto(processed.dataUrl);
      setPhotoBlob(processed.blob);
      setUsingSample(false);
      setPhotoLabel(file.name);
      setPhotoCheck(processed.check);
      setShowGuideOverlay(false);
      setConsent(false);
      setJob(null);
      setHoldingOriginal(false);
      setTryOnStatus(`Photo ready and EXIF stripped. Tick privacy consent to generate Size ${activeSize}.`);
    } catch {
      setTryOnStatus('Could not read that image. Try a standard JPEG, PNG, or WebP photo.');
    } finally {
      event.target.value = '';
    }
  }

  function useSamplePortrait() {
    pollAbortRef.current += 1;
    setView('tryon');
    setPhoto(samplePhoto);
    setPhotoBlob(null);
    setUsingSample(true);
    setPhotoLabel('Tentoes sample portrait');
    setPhotoCheck(null);
    setShowGuideOverlay(false);
    setConsent(true);
    setJob(null);
    setHoldingOriginal(false);
    setTryOnStatus(`Sample photo loaded. Click Generate Size ${activeSize} Try-On to preview.`);
  }

  function clearPhoto() {
    pollAbortRef.current += 1;
    setPhoto(null);
    setPhotoBlob(null);
    setUsingSample(false);
    setPhotoLabel('');
    setPhotoCheck(null);
    setShowGuideOverlay(true);
    setJob(null);
    setHoldingOriginal(false);
    setTryOnStatus(`Photo cleared. Follow the ${resolved.guide.title.toLowerCase()} silhouette.`);
  }

  async function generateTryOn() {
    if (!canTryOn) return;
    if (!photo) {
      setTryOnStatus(`Upload or take a ${resolved.guide.title.toLowerCase()} first.`);
      return;
    }
    if (!consent) {
      setTryOnStatus('Tick the privacy consent checkbox before generating your preview.');
      return;
    }
    const token = ++pollAbortRef.current;
    setProcessing(true);
    setShowGuideOverlay(false);
    setTryOnStatus(
      liveAi
        ? `Generating Size ${activeSize} ${product.name} (changing ${tryOnSlotLabel(resolved.slot).toLowerCase()} only)…`
        : `Checking Size ${activeSize} try-on job pipeline…`
    );

    try {
      const form = new FormData();
      form.set('productSlug', product.slug);
      if (colour) form.set('colour', colour);
      form.set('size', activeSize);
      form.set('heightCm', String(heightCm));
      form.set('build', build);
      form.set('consent', '1');
      if (usingSample && !photoBlob) form.set('useSample', '1');
      else if (photoBlob) form.set('photo', photoBlob, 'tryon-photo.jpg');
      else form.set('useSample', '1');

      const response = await fetch('/api/try-on/jobs', { method: 'POST', body: form });
      const data = await response.json() as { job?: TryOnJobResponse; visitor?: { remaining: number; limit: number }; error?: string };
      if (token !== pollAbortRef.current) return;
      if (data.visitor && typeof data.visitor.remaining === 'number') {
        setRemainingToday(data.visitor.remaining);
      }
      if (!response.ok || !data.job) {
        setProcessing(false);
        setTryOnStatus(data.error || 'Could not start AI try-on generation.');
        return;
      }

      let current = data.job;
      setJob(current);

      let attempts = 0;
      while ((current.status === 'queued' || current.status === 'processing') && attempts < 45) {
        if (token !== pollAbortRef.current) return;
        setTryOnStatus(current.status === 'queued' ? 'Queued for AI image generation…' : `Swapping ${tryOnSlotLabel(resolved.slot).toLowerCase()} in Size ${activeSize}…`);
        await new Promise(resolve => window.setTimeout(resolve, 1400));
        if (token !== pollAbortRef.current) return;
        const pollRes = await fetch('/api/try-on/jobs/' + encodeURIComponent(current.id), { cache: 'no-store' });
        const pollData = await pollRes.json() as { job?: TryOnJobResponse; error?: string };
        if (!pollRes.ok || !pollData.job) {
          setProcessing(false);
          setTryOnStatus(pollData.error || 'Try-on status check failed.');
          return;
        }
        current = pollData.job;
        setJob(current);
        attempts += 1;
      }

      if (token !== pollAbortRef.current) return;
      setProcessing(false);

      if (current.status === 'ready') {
        if (current.liveAi && current.resultUrl) {
          setTryOnStatus(
            current.cacheHit
              ? `Instant cached Size ${activeSize} fit ready. Switch sizes to compare, or add to bag.`
              : `Size ${activeSize} AI image ready — only your ${tryOnSlotLabel(resolved.slot).toLowerCase()} changed.`
          );
          setSavedSizes(prev => [
            { id: `${activeSize}-${Date.now()}`, size: activeSize, colour, previewDataUrl: current.resultUrl! },
            ...prev.filter(item => item.size !== activeSize)
          ].slice(0, 3));
        } else {
          setTryOnStatus(`Size ${activeSize} ready (${current.fitSummary}). Add GEMINI_API_KEY or OPENAI_API_KEY in Cloudflare secrets to enable live generated images.`);
        }
      } else if (current.status === 'failed') {
        setTryOnStatus(current.error || 'AI generation failed. Try a clearer photo matching the silhouette.');
      } else {
        setTryOnStatus('Generation is taking longer than expected. Please retry.');
      }
    } catch {
      if (token !== pollAbortRef.current) return;
      setProcessing(false);
      setTryOnStatus('Network issue while reaching Try-On Studio. Please retry.');
    }
  }

  async function downloadLookCard() {
    if (!liveResultUrl) return;
    try {
      const targetW = 1080;
      const targetH = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const img = await loadImageElement(liveResultUrl);
      const scaleCover = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
      const dw = img.naturalWidth * scaleCover;
      const dh = img.naturalHeight * scaleCover;
      ctx.drawImage(img, (targetW - dw) / 2, (targetH - dh) * 0.35, dw, dh);
      const grad = ctx.createLinearGradient(0, targetH * 0.72, 0, targetH);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, targetH * 0.72, targetW, targetH * 0.28);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px monospace';
      ctx.fillText(`TENTOES NETWORK WORLDWIDE  /  SIZE ${activeSize}`, 58, targetH * 0.89);
      ctx.font = '700 54px sans-serif';
      ctx.fillText(product.name.toUpperCase().slice(0, 30), 58, targetH * 0.945);
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `tentoes-${product.slug}-size-${activeSize.toLowerCase()}.png`;
      link.click();
      setTryOnStatus('Downloaded branded Tentoes look card.');
    } catch {
      setTryOnStatus('Could not download look card in this browser.');
    }
  }

  function addToBag() {
    if (!activeVariant || activeVariant.available < 1) {
      setBagMessage(`Size ${activeSize} is currently sold out or preview only.`);
      return;
    }
    const items = bagSnapshot();
    const inBag = items.find(item => item.variantId === activeVariant.id);
    if ((inBag && inBag.quantity >= Math.min(activeVariant.available, 10)) || (!inBag && items.length >= 20)) {
      setBagMessage('Your bag already contains the available quantity for this option or is full.');
      return;
    }
    try {
      saveBag(
        inBag
          ? items.map(item => (item === inBag ? { ...item, quantity: item.quantity + 1 } : item))
          : [...items, { variantId: activeVariant.id, quantity: 1 }]
      );
      setBagAdded(true);
      setBagMessage(`Added ${product.name} (Size ${activeVariant.size}) to your bag.`);
      if (job?.id) {
        void fetch('/api/try-on/jobs/' + encodeURIComponent(job.id), { method: 'POST' }).catch(() => {});
      }
    } catch {
      setBagMessage('Your browser blocked bag storage. Enable local storage to continue.');
    }
  }

  return <div className="section shell product-page" id="try-on">
    {/* LEFT COLUMN: Garment Showcase + Embedded Product-Only AI Try-On Display */}
    <div className="product-stage-column">
      {canTryOn && (
        <div className="product-stage-tabs" role="tablist" aria-label="Product display mode">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'product'}
            onClick={() => setView('product')}
          >Garment view</button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'tryon'}
            onClick={() => setView('tryon')}
          ><span className="product-tryon-dot" aria-hidden="true" />AI Try-On · Size {activeSize}</button>
        </div>
      )}

      {view === 'product' || !canTryOn ? (
        <>
          <div className="product-art">
            <img src={currentProductImage} alt={product.image_alt} width="550" height="550" fetchPriority="high" />
          </div>

          {gallery.length > 1 && (
            <div className="product-gallery-strip" role="group" aria-label="Product angles">
              {gallery.map((src, idx) => (
                <button
                  type="button"
                  key={src}
                  className="product-gallery-thumb"
                  aria-pressed={activePhotoIndex === idx}
                  aria-label={`View photo ${idx + 1} of ${gallery.length}`}
                  onClick={() => setActivePhotoIndex(idx)}
                >
                  <img src={src} alt="" width="88" height="88" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          {/* Visible embedded Try-On display dock directly under the selected garment (only when owner enabled) */}
          {canTryOn && (
            <section className="product-tryon-dock" aria-label="Embedded AI Try-On preview">
              <div className="product-tryon-dock-thumb" onClick={() => setView('tryon')} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setView('tryon'); }}>
                <TryOnSilhouette guide={resolved.guide} />
              </div>
              <div className="product-tryon-dock-body">
                <span className="mini">AI Try-On · {resolved.guide.shortLabel}</span>
                <h2>See {product.name} on you in Size {activeSize}</h2>
                <p>{resolved.guide.replaceRule}</p>
                <div className="product-tryon-dock-actions">
                  <label className="try-on-upload button light small">
                    <span>Upload photo</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
                  </label>
                  <label className="try-on-upload button secondary small">
                    <span>Take photo</span>
                    <input type="file" accept="image/*" capture={resolved.guide.cameraFacing} onChange={choosePhoto} />
                  </label>
                  <button type="button" className="text-button" onClick={() => setView('tryon')}>Open silhouette guide</button>
                </div>
              </div>
            </section>
          )}
        </>
      ) : (
        <section className="product-tryon-panel" aria-label={`AI Try-On for ${product.name}`}>
          <div className="try-on-stage-heading">
            <div>
              <p className="mini">{providerLabel}{job?.cacheHit ? ' · Cached' : ''} · {remainingToday} of {visitorLimit} previews left today</p>
              <h2>{liveResultUrl ? `Size ${activeSize} AI Fit` : photo ? 'Your photo' : resolved.guide.title}</h2>
            </div>
            <span className="try-on-status" data-ready={Boolean(liveResultUrl)}>
              {processing ? 'Generating' : liveResultUrl ? `AI · ${activeSize}` : previewReady ? 'Key Needed' : resolved.guide.shortLabel}
            </span>
          </div>

          <div
            className="try-on-stage"
            data-processing={processing}
            data-holdable={Boolean(liveResultUrl)}
            onPointerDown={liveResultUrl ? () => setHoldingOriginal(true) : undefined}
            onPointerUp={liveResultUrl ? () => setHoldingOriginal(false) : undefined}
            onPointerLeave={liveResultUrl ? () => setHoldingOriginal(false) : undefined}
            onPointerCancel={liveResultUrl ? () => setHoldingOriginal(false) : undefined}
            onContextMenu={liveResultUrl ? event => event.preventDefault() : undefined}
          >
            {photo ? (
              <>
                <img className="try-on-person" src={photo} alt={photoLabel} draggable={false} />
                {showGuideOverlay && !liveResultUrl && <TryOnSilhouette guide={resolved.guide} overlay />}
              </>
            ) : (
              <TryOnSilhouette guide={resolved.guide} />
            )}

            {liveResultUrl && (
              <div className="try-on-after-layer" data-holding={holdingOriginal}>
                <img className="try-on-person try-on-ai-result" src={liveResultUrl} alt={`AI try-on wearing ${product.name} in Size ${activeSize}`} draggable={false} />
              </div>
            )}

            {liveResultUrl && (
              <div className="try-on-hold-badge" data-holding={holdingOriginal} aria-hidden="true">
                {holdingOriginal ? 'ORIGINAL (BEFORE)' : 'HOLD PHOTO FOR BEFORE'}
              </div>
            )}

            {previewReady && !liveResultUrl && (
              <div className="try-on-pending try-on-live-needed">
                <span>LIVE AI IMAGE GENERATOR NOT CONNECTED YET</span>
                <strong>{product.name} · Size {activeSize}</strong>
                <small>{fitProfile.summary}. {resolved.guide.replaceRule}</small>
                <small>Add <code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code> in Cloudflare Worker secrets to generate the photorealistic swapped image here.</small>
              </div>
            )}

            <div className="try-on-stage-label">
              <span>{processing ? 'REPLACING APPAREL ONLY' : liveResultUrl ? (holdingOriginal ? 'ORIGINAL PHOTO' : `SIZE ${activeSize} / AI GENERATED`) : resolved.guide.shortLabel.toUpperCase()}</span>
              <strong>{product.name} · {activeSize}</strong>
            </div>
          </div>

          <div className="try-on-guide-card">
            <div className="try-on-guide-head">
              <strong>{resolved.guide.title}</strong>
              {photo && !liveResultUrl && (
                <button type="button" className="text-button" onClick={() => setShowGuideOverlay(v => !v)}>
                  {showGuideOverlay ? 'Hide silhouette guide' : 'Show silhouette guide'}
                </button>
              )}
            </div>
            <p>{resolved.guide.instruction}</p>
            <p className="try-on-replace-rule">{resolved.guide.replaceRule}</p>
          </div>

          <div className="try-on-upload-row">
            <label className="try-on-upload button light small">
              <span>{photo ? 'Replace photo' : 'Upload photo'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
            </label>
            <label className="try-on-upload button secondary small">
              <span>Take photo</span>
              <input type="file" accept="image/*" capture={resolved.guide.cameraFacing} onChange={choosePhoto} />
            </label>
          </div>
          <div className="try-on-photo-links">
            {!usingSample && <button type="button" className="text-button" onClick={useSamplePortrait}>Use sample photo</button>}
            {photo && <button type="button" className="text-button" onClick={clearPhoto}>Clear photo</button>}
          </div>

          {photoCheck && (
            <div className="try-on-preflight">
              <div className="try-on-preflight-meta">
                <span>EXIF stripped</span>
                <span>{photoCheck.width}×{photoCheck.height}</span>
                <span>{photoCheck.kb} KB</span>
                <span>Lighting: {photoCheck.lighting}</span>
              </div>
              {photoCheck.warnings.length > 0 && <ul>{photoCheck.warnings.map(item => <li key={item}>{item}</li>)}</ul>}
            </div>
          )}

          <label className="try-on-consent">
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
            <span>Use my photo only to generate this Size {activeSize} preview (temporary files expire within 24 hours).</span>
          </label>

          <p className="try-on-status-copy" role="status" aria-live="polite">{tryOnStatus}</p>

          <div className="button-row try-on-actions">
            <button type="button" className="button light" onClick={generateTryOn} disabled={processing || !photo}>
              {processing ? `Generating Size ${activeSize}…` : liveResultUrl ? `Regenerate Size ${activeSize}` : `Generate Size ${activeSize} Try-On`}
            </button>
            <button
              type="button"
              className="button secondary try-on-hold-btn"
              disabled={!liveResultUrl}
              onPointerDown={() => setHoldingOriginal(true)}
              onPointerUp={() => setHoldingOriginal(false)}
              onPointerLeave={() => setHoldingOriginal(false)}
              onPointerCancel={() => setHoldingOriginal(false)}
              onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') setHoldingOriginal(true); }}
              onKeyUp={() => setHoldingOriginal(false)}
              onBlur={() => setHoldingOriginal(false)}
            >
              {holdingOriginal ? 'Showing original…' : 'Hold for before'}
            </button>
            {liveResultUrl && <button type="button" className="button secondary" onClick={downloadLookCard}>Download card</button>}
          </div>

          {savedSizes.length >= 2 && (
            <div className="try-on-side-compare">
              <div className="try-on-side-compare-head"><h3>Compare your generated sizes</h3></div>
              <div className="try-on-side-compare-grid">
                {savedSizes.slice(0, 2).map(look => (
                  <figure key={look.id}>
                    <img src={look.previewDataUrl} alt={`${product.name} Size ${look.size}`} />
                    <figcaption><strong>Size {look.size}</strong></figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>

    {/* RIGHT COLUMN: Product Details, Synced Size/Colour, Add to Bag */}
    <div className="product-info">
      <Link href="/shop" className="underlined">Back to collection</Link>
      <p className="mini">{product.collection}</p>
      <h1>{product.name}</h1>
      {mode !== 'preview' && <p className="price"><DisplayPrice kobo={product.price_kobo} /></p>}
      <p className="product-description">{product.description}</p>

      {colours.length > 1 ? (
        <fieldset>
          <legend>Colour</legend>
          <div className="filters">
            {colours.map(item => (
              <button
                type="button"
                key={item}
                aria-pressed={colour === item}
                onClick={() => { setColour(item); setJob(null); setBagMessage(''); setBagAdded(false); }}
              >{item}</button>
            ))}
          </div>
        </fieldset>
      ) : colour ? <p className="mini">{colour}</p> : null}

      {sizes.length > 0 && (
        <fieldset>
          <legend>{canTryOn ? 'Select size (updates AI Try-On & bag)' : 'Select size'}</legend>
          <div className="filters">
            {colourVariants.map(item => (
              <button
                type="button"
                key={item.id}
                disabled={!canTryOn && item.available < 1}
                aria-label={item.size + (item.available ? '' : ' preview / sold out')}
                aria-pressed={activeSize === item.size}
                onClick={() => chooseSize(item.size)}
              >{item.size}{item.available < 1 ? ' · preview' : ''}</button>
            ))}
          </div>
        </fieldset>
      )}

      {canTryOn && (
        <div className="product-fit-sync">
          <p className="try-on-fit-badge"><strong>{fitProfile.summary}</strong></p>
          <details className="try-on-size-helper">
            <summary>Tune height &amp; build ({heightCm} cm · {build}){sizeHint ? ` — Suggested: ${sizeHint.size}` : ''}</summary>
            <div className="try-on-size-inputs">
              <label>Height ({heightCm} cm)
                <input type="range" min="150" max="205" step="1" value={heightCm} onChange={e => { setHeightCm(Number(e.target.value)); setJob(null); }} />
              </label>
              <div className="try-on-variant-group">
                <span className="mini">Body build</span>
                <div className="filters">
                  {tryOnBuilds.map(item => (
                    <button type="button" key={item} aria-pressed={build === item} onClick={() => { setBuild(item); setJob(null); }}>{item}</button>
                  ))}
                </div>
              </div>
              <div className="try-on-variant-group">
                <span className="mini">Preferred drape</span>
                <div className="filters">
                  {(['fitted', 'relaxed', 'oversized'] as SizePreference[]).map(pref => (
                    <button type="button" key={pref} aria-pressed={fitPref === pref} onClick={() => setFitPref(pref)}>{pref}</button>
                  ))}
                </div>
              </div>
              {sizeHint && <p className="try-on-size-note">{sizeHint.note}</p>}
            </div>
          </details>
        </div>
      )}

      {mode === 'preview' ? (
        <div>
          <p className="notice">Sales open soon.</p>
          <a href={waitlist} className="button red">Get drop updates</a>
        </div>
      ) : hasStock && activeVariant && activeVariant.available > 0 ? (
        <div className="product-options">
          <button type="button" className="button red block" onClick={addToBag}>
            Add Size {activeVariant.size} to bag
          </button>
          {bagMessage && <p role="status">{bagMessage} {bagAdded && <Link className="underlined" href="/bag">View bag</Link>}</p>}
        </div>
      ) : (
        <p className="notice">This size is currently sold out or preview only.</p>
      )}

      <details>
        <summary>Delivery and order help</summary>
        <p>Check your delivery area and total at checkout. <Link className="underlined" href="/shipping">Delivery information</Link></p>
      </details>
    </div>
  </div>;
}
