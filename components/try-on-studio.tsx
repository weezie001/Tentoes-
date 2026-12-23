'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bagSnapshot, saveBag } from '@/components/bag';
import { DisplayPrice } from '@/components/store-currency';
import type { Product, StoreMode, TryOnJobStatus, TryOnProviderId, TryOnSlot } from '@/lib/types';
import { resolveTryOn, suggestSize, tryOnSlotLabel, type SizePreference } from '@/lib/try-on';

const samplePhoto = '/media/campaign/charcoal-portrait.webp';
const looksStorageKey = 'tentoes.tryon.looks.v2';

type TryOnJobResponse = {
  id: string;
  status: TryOnJobStatus;
  productSlug: string;
  colour: string | null;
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
  portrait: boolean;
  lighting: 'good' | 'dim' | 'bright';
  warnings: string[];
};

type SavedLook = {
  id: string;
  slug: string;
  name: string;
  collection: string;
  colour: string;
  previewDataUrl: string;
  outfitSlugs: string[];
  savedAt: number;
};

type Props = {
  products: Product[];
  initialSlug?: string;
  initialColour?: string;
  storeMode: StoreMode;
  aiEnabled: boolean;
  liveAi: boolean;
  providerLabel: string;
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

async function preprocessUpload(file: File): Promise<{ blob: Blob; dataUrl: string; check: PhotoCheck }> {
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
    if (!ctx) throw new Error('Browser canvas is unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    // Sample luminance for basic exposure pre-check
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
      canvas.toBlob(
        result => (result ? resolve(result) : reject(new Error('Could not encode image.'))),
        'image/jpeg',
        0.88
      );
    });
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const warnings: string[] = [];
    const portrait = height >= width * 0.95;
    if (img.naturalWidth < 420 || img.naturalHeight < 480) {
      warnings.push('Low resolution photo — a sharper portrait gives better garment detail.');
    }
    if (!portrait) {
      warnings.push('Portrait (vertical) framing fits tops, sets, and bottoms more accurately.');
    }
    const lighting: PhotoCheck['lighting'] = avgLum < 52 ? 'dim' : avgLum > 228 ? 'bright' : 'good';
    if (lighting === 'dim') warnings.push('Photo looks dark — brighter front lighting improves drape realism.');
    if (lighting === 'bright') warnings.push('Photo looks overexposed — softer light preserves fabric contrast.');

    return {
      blob,
      dataUrl,
      check: {
        width,
        height,
        kb: Math.max(1, Math.round(blob.size / 1024)),
        portrait,
        lighting,
        warnings
      }
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function TryOnStudio({ products, initialSlug, initialColour, storeMode, aiEnabled, liveAi, providerLabel }: Props) {
  const initialProduct = products.find(p => p.slug === initialSlug) ?? products.find(p => resolveTryOn(p).enabled) ?? products[0];

  const [originalPhoto, setOriginalPhoto] = useState(samplePhoto);
  const [basePhoto, setBasePhoto] = useState(samplePhoto);
  const [baseBlob, setBaseBlob] = useState<Blob | null>(null);
  const [usingSample, setUsingSample] = useState(true);
  const [photoLabel, setPhotoLabel] = useState('Tentoes sample photo');
  const [photoCheck, setPhotoCheck] = useState<PhotoCheck | null>(null);
  const [consent, setConsent] = useState(true);

  const [collection, setCollection] = useState('All');
  const [selectedSlug, setSelectedSlug] = useState(initialProduct?.slug ?? '');
  const [selectedColour, setSelectedColour] = useState(initialColour ?? initialProduct?.variants[0]?.colour ?? '');
  const [selectedVariantId, setSelectedVariantId] = useState('');

  const [scale, setScale] = useState(1);
  const [offsetY, setOffsetY] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const [opacity, setOpacity] = useState(0.95);

  const [job, setJob] = useState<TryOnJobResponse | null>(null);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState(aiEnabled ? 'Choose a piece and create a fit preview.' : 'AI Try-On is currently paused by Tentoes staff.');
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareSplit, setCompareSplit] = useState(52);
  const [outfitStack, setOutfitStack] = useState<{ slug: string; name: string; slot: TryOnSlot }[]>([]);

  const [heightCm, setHeightCm] = useState(176);
  const [fitPref, setFitPref] = useState<SizePreference>('relaxed');
  const [bagNotice, setBagNotice] = useState('');
  const [bagAdded, setBagAdded] = useState(false);

  const [savedLooks, setSavedLooks] = useState<SavedLook[]>([]);
  const [compareLookIds, setCompareLookIds] = useState<string[]>([]);

  const pollAbortRef = useRef<number>(0);

  const selected = products.find(p => p.slug === selectedSlug) ?? products[0];
  const resolved = selected ? resolveTryOn(selected) : null;
  const collections = useMemo(() => ['All', ...Array.from(new Set(products.map(p => p.collection)))], [products]);
  const visible = collection === 'All' ? products : products.filter(p => p.collection === collection);

  const colours = useMemo(
    () => (selected ? Array.from(new Set(selected.variants.map(v => v.colour))) : []),
    [selected]
  );
  const activeColour = colours.includes(selectedColour) ? selectedColour : (colours[0] ?? '');
  const colourVariants = useMemo(
    () => (selected ? selected.variants.filter(v => v.colour === activeColour) : []),
    [selected, activeColour]
  );
  const sizeHint = useMemo(
    () => suggestSize(colourVariants, heightCm, fitPref),
    [colourVariants, heightCm, fitPref]
  );

  const recommendations = useMemo(() => {
    if (!selected || !resolved) return [];
    const complementary = products.filter(p => {
      if (p.slug === selected.slug) return false;
      const r = resolveTryOn(p);
      return r.enabled && r.slot !== resolved.slot;
    });
    const sameWorld = products.filter(p => p.collection === selected.collection && p.slug !== selected.slug);
    const pool = [...complementary, ...sameWorld, ...products.filter(p => p.slug !== selected.slug)];
    const unique: Product[] = [];
    for (const item of pool) {
      if (!unique.some(u => u.id === item.id)) unique.push(item);
      if (unique.length >= 3) break;
    }
    return unique;
  }, [products, selected, resolved]);

  const previewReady = job?.status === 'ready' && job.productSlug === selected?.slug;
  const liveResultUrl = previewReady && job?.liveAi && job.resultUrl ? job.resultUrl : null;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(looksStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedLook[];
        if (Array.isArray(parsed)) setSavedLooks(parsed.slice(0, 6));
      }
    } catch {
      // ignore storage errors
    }
    return () => {
      pollAbortRef.current += 1;
    };
  }, []);

  function resetFitControls() {
    setScale(1);
    setOffsetY(0);
    setOffsetX(0);
    setOpacity(0.95);
  }

  function chooseProduct(slug: string) {
    pollAbortRef.current += 1;
    const next = products.find(p => p.slug === slug);
    setSelectedSlug(slug);
    setSelectedColour(next?.variants[0]?.colour ?? '');
    setSelectedVariantId('');
    setBagNotice('');
    setBagAdded(false);
    resetFitControls();
    setProcessing(false);
    setJob(null);
    setCompareOpen(false);
    setStatus(next && resolveTryOn(next).enabled ? 'Piece selected. Create a preview when your photo is ready.' : 'This piece is waiting on an individual garment reference photo.');
  }

  async function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatus('Please choose a JPG, PNG or WebP photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setStatus('That photo is over 10 MB. Choose a smaller image.');
      return;
    }
    setStatus('Optimising photo and stripping EXIF metadata…');
    try {
      const processed = await preprocessUpload(file);
      pollAbortRef.current += 1;
      setOriginalPhoto(processed.dataUrl);
      setBasePhoto(processed.dataUrl);
      setBaseBlob(processed.blob);
      setUsingSample(false);
      setPhotoLabel(file.name);
      setPhotoCheck(processed.check);
      setConsent(false);
      setOutfitStack([]);
      setJob(null);
      setCompareOpen(false);
      setStatus(
        processed.check.warnings.length
          ? 'Photo ready with tips below. Confirm privacy consent to generate your fit.'
          : 'Photo optimised and EXIF stripped. Confirm privacy consent to create a preview.'
      );
    } catch {
      setStatus('Could not read that image. Try a standard JPEG, PNG, or WebP photo.');
    }
  }

  function restoreSamplePhoto() {
    pollAbortRef.current += 1;
    setOriginalPhoto(samplePhoto);
    setBasePhoto(samplePhoto);
    setBaseBlob(null);
    setUsingSample(true);
    setPhotoLabel('Tentoes sample photo');
    setPhotoCheck(null);
    setConsent(true);
    setOutfitStack([]);
    setJob(null);
    setCompareOpen(false);
    setStatus('Sample photo restored.');
  }

  async function renderCompositeCanvas(options: { branded?: boolean; width?: number; height?: number } = {}): Promise<HTMLCanvasElement> {
    const targetW = options.width ?? 800;
    const targetH = options.height ?? 1000;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.fillStyle = '#181818';
    ctx.fillRect(0, 0, targetW, targetH);

    const drawCover = (img: HTMLImageElement, focusY = 0.38) => {
      const scaleCover = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
      const dw = img.naturalWidth * scaleCover;
      const dh = img.naturalHeight * scaleCover;
      const dx = (targetW - dw) / 2;
      const dy = (targetH - dh) * focusY;
      ctx.drawImage(img, dx, dy, dw, dh);
    };

    if (liveResultUrl) {
      const resultImg = await loadImageElement(liveResultUrl);
      drawCover(resultImg, 0.35);
    } else {
      const personImg = await loadImageElement(basePhoto);
      drawCover(personImg, 0.38);

      if (previewReady && resolved && selected) {
        const garmentImg = await loadImageElement(resolved.garmentUrl);
        const drawW = (targetW * (resolved.placement.width * scale)) / 100;
        const drawH = (garmentImg.naturalHeight / Math.max(1, garmentImg.naturalWidth)) * drawW;
        const centerX = targetW * (0.5 + offsetX / 100);
        const topY = (targetH * (resolved.placement.top + offsetY)) / 100;
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = targetW * 0.03;
        ctx.shadowOffsetY = targetH * 0.015;
        if (!resolved.isCutout) {
          const radius = targetW * 0.024;
          const x = centerX - drawW / 2;
          ctx.beginPath();
          ctx.roundRect(x, topY, drawW, drawH, radius);
          ctx.clip();
        }
        ctx.drawImage(garmentImg, centerX - drawW / 2, topY, drawW, drawH);
        ctx.restore();
      }
    }

    if (options.branded && selected) {
      const grad = ctx.createLinearGradient(0, targetH * 0.72, 0, targetH);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, targetH * 0.72, targetW, targetH * 0.28);

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(targetW * 0.022)}px monospace`;
      ctx.fillText('TENTOES NETWORK WORLDWIDE  /  AI TRY-ON', targetW * 0.055, targetH * 0.89);

      ctx.font = `700 ${Math.round(targetW * 0.052)}px sans-serif`;
      ctx.fillText(selected.name.toUpperCase().slice(0, 32), targetW * 0.055, targetH * 0.945);
    }

    return canvas;
  }

  async function createPreview() {
    if (!selected || !resolved) return;
    if (!aiEnabled) {
      setStatus('AI Try-On is currently paused by Tentoes staff.');
      return;
    }
    if (!resolved.enabled) {
      setStatus('This piece is waiting on an individual garment asset.');
      return;
    }
    if (!consent) {
      setStatus('Please tick the privacy consent box before creating your preview.');
      return;
    }

    const token = ++pollAbortRef.current;
    setProcessing(true);
    setBagNotice('');
    setBagAdded(false);
    setStatus(liveAi ? 'Submitting photo to AI Try-On queue…' : 'Creating try-on session…');

    try {
      const form = new FormData();
      form.set('productSlug', selected.slug);
      if (activeColour) form.set('colour', activeColour);
      form.set('consent', '1');
      if (usingSample && !baseBlob) {
        form.set('useSample', '1');
      } else if (baseBlob) {
        form.set('photo', baseBlob, 'tryon-photo.jpg');
      } else {
        form.set('useSample', '1');
      }

      const response = await fetch('/api/try-on/jobs', { method: 'POST', body: form });
      const data = await response.json() as { job?: TryOnJobResponse; error?: string };
      if (token !== pollAbortRef.current) return;
      if (!response.ok || !data.job) {
        setProcessing(false);
        setStatus(data.error || 'Could not start try-on preview.');
        return;
      }

      let current = data.job;
      setJob(current);

      let attempts = 0;
      while ((current.status === 'queued' || current.status === 'processing') && attempts < 45) {
        if (token !== pollAbortRef.current) return;
        setStatus(current.status === 'queued' ? 'Queued for AI fitting…' : 'Draping Tentoes piece onto your photo…');
        await new Promise(resolve => window.setTimeout(resolve, 1400));
        if (token !== pollAbortRef.current) return;
        const pollRes = await fetch('/api/try-on/jobs/' + encodeURIComponent(current.id), { cache: 'no-store' });
        const pollData = await pollRes.json() as { job?: TryOnJobResponse; error?: string };
        if (!pollRes.ok || !pollData.job) {
          setProcessing(false);
          setStatus(pollData.error || 'Try-on status check failed.');
          return;
        }
        current = pollData.job;
        setJob(current);
        attempts += 1;
      }

      if (token !== pollAbortRef.current) return;
      setProcessing(false);

      if (current.status === 'ready') {
        if (current.liveAi) {
          setStatus(current.cacheHit ? 'Instant cached AI fit ready. Slide to compare before and after.' : 'AI try-on ready. Slide to compare before and after, or layer another piece.');
        } else {
          setStatus(current.cacheHit ? 'Cached studio preview ready. Fine-tune fit controls or layer another piece.' : 'Studio preview ready. Fine-tune placement or connect a live VTON API key for full cloth draping.');
        }
      } else if (current.status === 'failed') {
        setStatus(current.error || 'Try-on render failed. Try a clearer front-facing photo.');
      } else {
        setStatus('The AI fitting model is taking longer than expected. Please try again in a moment.');
      }
    } catch {
      if (token !== pollAbortRef.current) return;
      setProcessing(false);
      setStatus('Network issue while reaching Try-On Studio. Please retry.');
    }
  }

  async function layerCurrentLook() {
    if (!previewReady || !selected || !resolved) return;
    try {
      const canvas = await renderCompositeCanvas({ width: 960, height: 1200 });
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Export failed'))), 'image/jpeg', 0.9);
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setBasePhoto(dataUrl);
      setBaseBlob(blob);
      setUsingSample(false);
      setOutfitStack(prev => {
        const filtered = prev.filter(item => item.slot !== resolved.slot);
        return [...filtered, { slug: selected.slug, name: selected.name, slot: resolved.slot }];
      });
      setJob(null);
      setCompareOpen(false);
      resetFitControls();
      setStatus(`Locked ${selected.name} onto your look. Pick another slot (like Bottoms or Headwear) to layer on top.`);
    } catch {
      setStatus('Could not lock this layer. Try generating the preview again.');
    }
  }

  function resetOutfitLayers() {
    setBasePhoto(originalPhoto);
    if (originalPhoto === samplePhoto) {
      setBaseBlob(null);
      setUsingSample(true);
    }
    setOutfitStack([]);
    setJob(null);
    setCompareOpen(false);
    setStatus('Returned to your original base photo.');
  }

  async function saveLook() {
    if (!selected || !previewReady) return;
    try {
      const canvas = await renderCompositeCanvas({ width: 420, height: 525 });
      const thumb = canvas.toDataURL('image/jpeg', 0.76);
      const entry: SavedLook = {
        id: `${selected.slug}-${Date.now()}`,
        slug: selected.slug,
        name: selected.name,
        collection: selected.collection,
        colour: activeColour,
        previewDataUrl: thumb,
        outfitSlugs: [...outfitStack.map(o => o.slug), selected.slug],
        savedAt: Date.now()
      };
      const next = [entry, ...savedLooks.filter(item => item.slug !== selected.slug)].slice(0, 6);
      setSavedLooks(next);
      window.localStorage.setItem(looksStorageKey, JSON.stringify(next));
      setStatus('Look saved to your Saved Looks tray below.');
    } catch {
      setStatus('Your browser blocked local saving. You can still download or share the look card.');
    }
  }

  function deleteSavedLook(id: string) {
    const next = savedLooks.filter(item => item.id !== id);
    setSavedLooks(next);
    setCompareLookIds(prev => prev.filter(cid => cid !== id));
    try {
      window.localStorage.setItem(looksStorageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function toggleCompareLook(id: string) {
    setCompareLookIds(prev => {
      if (prev.includes(id)) return prev.filter(item => item !== id);
      return [...prev.slice(-1), id];
    });
  }

  async function downloadLookCard() {
    if (!selected || !previewReady) return;
    try {
      const canvas = await renderCompositeCanvas({ branded: true, width: 1080, height: 1350 });
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `tentoes-tryon-${selected.slug}.png`;
      link.click();
      setStatus('Downloaded branded Tentoes look card.');
    } catch {
      setStatus('Could not export look card in this browser.');
    }
  }

  async function shareLook() {
    if (!selected) return;
    const params = new URLSearchParams({ piece: selected.slug });
    if (activeColour) params.set('colour', activeColour);
    const url = `${window.location.origin}/try-on?${params.toString()}`;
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

  function addToBagFromTryOn() {
    if (!selected) return;
    const option = selected.variants.find(item => item.id === selectedVariantId);
    if (!option || option.available < 1) {
      setBagNotice('Choose an in-stock size first.');
      return;
    }
    const items = bagSnapshot();
    const inBag = items.find(item => item.variantId === option.id);
    if ((inBag && inBag.quantity >= Math.min(option.available, 10)) || (!inBag && items.length >= 20)) {
      setBagNotice('Your bag already holds the available quantity for this option.');
      return;
    }
    try {
      saveBag(
        inBag
          ? items.map(item => (item === inBag ? { ...item, quantity: item.quantity + 1 } : item))
          : [...items, { variantId: option.id, quantity: 1 }]
      );
      setBagAdded(true);
      setBagNotice(`Added ${selected.name} (${option.size}) to your bag.`);
      if (job?.id) {
        void fetch('/api/try-on/jobs/' + encodeURIComponent(job.id), { method: 'POST' }).catch(() => {});
      }
    } catch {
      setBagNotice('Your browser blocked bag storage. Enable local storage to add items.');
    }
  }

  if (!products.length) {
    return <div className="empty-state"><h2>The fitting room is waiting.</h2><p>Add a published product before opening Try-On Studio.</p></div>;
  }

  const hasAvailableStock = selected ? selected.variants.some(v => v.available > 0) : false;
  const comparedLooks = savedLooks.filter(look => compareLookIds.includes(look.id));

  return <div className="try-on-studio">
    <div className="try-on-layout">
      <section className="try-on-stage-panel" aria-labelledby="try-on-preview-title">
        <div className="try-on-stage-heading">
          <div>
            <p className="mini">{providerLabel}{job?.cacheHit ? ' · Cached' : ''}</p>
            <h2 id="try-on-preview-title">Your look</h2>
          </div>
          <span className="try-on-status" data-ready={previewReady}>
            {processing ? 'Fitting' : previewReady ? (job?.liveAi ? 'AI Ready' : 'Studio Ready') : 'Standby'}
          </span>
        </div>

        {outfitStack.length > 0 && <div className="try-on-outfit-bar">
          <span className="mini">Layered outfit:</span>
          {outfitStack.map(item => <span key={item.slot} className="try-on-pill">{tryOnSlotLabel(item.slot)}: {item.name}</span>)}
          <button type="button" className="text-button" onClick={resetOutfitLayers}>Reset layers</button>
        </div>}

        <div className="try-on-stage" data-processing={processing}>
          {/* Before layer (original photo) */}
          <img className="try-on-person" src={compareOpen ? originalPhoto : basePhoto} alt={photoLabel} />
          <div className="try-on-grid" aria-hidden="true" />

          {/* After layer (AI result OR studio compositor) */}
          {previewReady && selected && resolved && <div
            className="try-on-after-layer"
            style={compareOpen ? { clipPath: `inset(0 0 0 ${compareSplit}%)` } : undefined}
          >
            {liveResultUrl ? (
              <img className="try-on-person try-on-ai-result" src={liveResultUrl} alt={`AI try-on preview wearing ${selected.name}`} />
            ) : (
              <>
                <img className="try-on-person" src={basePhoto} alt="" aria-hidden="true" />
                {resolved.enabled && <img
                  className={resolved.isCutout ? 'try-on-garment' : 'try-on-garment try-on-garment-card'}
                  src={resolved.garmentUrl}
                  alt=""
                  style={{
                    top: `${resolved.placement.top + offsetY}%`,
                    left: `${50 + offsetX}%`,
                    width: `${resolved.placement.width * scale}%`,
                    opacity
                  }}
                />}
              </>
            )}
          </div>}

          {compareOpen && previewReady && <div className="try-on-divider" style={{ left: `${compareSplit}%` }} aria-hidden="true">
            <span>BEFORE</span><span>AFTER</span>
          </div>}

          {selected && resolved && !resolved.enabled && <div className="try-on-pending">
            <span>GARMENT REFERENCE NEXT</span>
            <strong>{selected.name}</strong>
            <small>This group or accessory listing needs an individual product cutout before virtual fitting.</small>
          </div>}

          <div className="try-on-stage-label">
            <span>{processing ? 'FITTING THE PIECE' : previewReady ? (job?.liveAi ? 'TENTOES / AI FIT' : 'TENTOES / STUDIO FIT') : 'READY TO FIT'}</span>
            <strong>{selected?.name}</strong>
          </div>
        </div>

        <p className="try-on-status-copy" role="status" aria-live="polite">{status}</p>

        {compareOpen && previewReady && <div className="try-on-compare-slider">
          <label>Before / After split ({compareSplit}%)
            <input type="range" min="5" max="95" step="1" value={compareSplit} onChange={e => setCompareSplit(Number(e.target.value))} />
          </label>
        </div>}

        {previewReady && !liveResultUrl && <div className="try-on-controls">
          <label>Fit scale <input type="range" min=".72" max="1.35" step=".01" value={scale} onChange={e => setScale(Number(e.target.value))} /></label>
          <label>Vertical position <input type="range" min="-18" max="18" step="1" value={offsetY} onChange={e => setOffsetY(Number(e.target.value))} /></label>
          <label>Horizontal position <input type="range" min="-18" max="18" step="1" value={offsetX} onChange={e => setOffsetX(Number(e.target.value))} /></label>
          <label>Blend opacity <input type="range" min=".55" max="1" step=".01" value={opacity} onChange={e => setOpacity(Number(e.target.value))} /></label>
        </div>}

        <div className="button-row try-on-actions">
          <button type="button" className="button light" onClick={createPreview} disabled={processing || !aiEnabled || !resolved?.enabled}>
            {processing ? 'Fitting…' : previewReady ? 'Regenerate preview' : 'Create preview'}
          </button>
          <button type="button" className="button secondary" onClick={() => setCompareOpen(v => !v)} disabled={!previewReady}>
            {compareOpen ? 'Hide compare' : 'Before / After'}
          </button>
          <button type="button" className="button secondary" onClick={layerCurrentLook} disabled={!previewReady}>
            Layer next piece
          </button>
        </div>

        <div className="button-row try-on-secondary-actions">
          <button type="button" className="button secondary" onClick={saveLook} disabled={!previewReady}>Save look</button>
          <button type="button" className="button secondary" onClick={downloadLookCard} disabled={!previewReady}>Download card</button>
          <button type="button" className="button secondary" onClick={shareLook} disabled={!selected}>Share link</button>
          {previewReady && !liveResultUrl && <button type="button" className="text-button" onClick={resetFitControls}>Reset fit</button>}
        </div>
      </section>

      <aside className="try-on-controls-panel" aria-label="Try-On controls">
        <div className="try-on-step"><span>01</span><div><h3>Your photo</h3><p>Use a clear, front-facing portrait. EXIF data is stripped automatically before upload.</p></div></div>
        <label className="try-on-upload button light">
          <span>{usingSample ? 'Upload your photo' : 'Replace photo'}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
        </label>
        {!usingSample && <button type="button" className="text-button" onClick={restoreSamplePhoto}>Use sample photo</button>}

        {photoCheck && <div className="try-on-preflight">
          <div className="try-on-preflight-meta">
            <span>EXIF stripped</span>
            <span>{photoCheck.width}×{photoCheck.height}</span>
            <span>{photoCheck.kb} KB</span>
            <span>Lighting: {photoCheck.lighting}</span>
          </div>
          {photoCheck.warnings.length > 0 && <ul>{photoCheck.warnings.map(item => <li key={item}>{item}</li>)}</ul>}
        </div>}

        <label className="try-on-consent">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
          <span>Use my photo only to generate this preview (temporary files expire within 24 hours).</span>
        </label>

        <div className="try-on-step"><span>02</span><div><h3>Choose a piece</h3><p>Try tops, jerseys, tracksuits, bottoms, or headwear from the Tentoes collection.</p></div></div>
        <div className="filters try-on-categories" aria-label="Filter try-on pieces">
          {collections.map(item => <button type="button" key={item} aria-pressed={item === collection} onClick={() => setCollection(item)}>{item}</button>)}
        </div>
        <div className="try-on-product-list">
          {visible.map(product => {
            const info = resolveTryOn(product);
            return <button type="button" className="try-on-product" key={product.id} aria-pressed={product.slug === selected?.slug} onClick={() => chooseProduct(product.slug)}>
              <span className="try-on-product-image"><img src={product.image_url} alt="" loading="lazy" /></span>
              <span>
                <strong>{product.name}</strong>
                <small>{info.enabled ? tryOnSlotLabel(info.slot) : 'Cutout pending'}</small>
              </span>
            </button>;
          })}
        </div>

        <div className="try-on-step"><span>03</span><div><h3>Size &amp; add to bag</h3><p>Lock in your Tentoes size right from the fitting room.</p></div></div>
        {selected && <div className="try-on-shop-box">
          <div className="try-on-shop-head">
            <strong>{selected.name}</strong>
            {storeMode !== 'preview' && <span className="try-on-price"><DisplayPrice kobo={selected.price_kobo} /></span>}
          </div>

          <details className="try-on-size-helper">
            <summary>Size guide helper {sizeHint ? `— Suggested: ${sizeHint.size}` : ''}</summary>
            <div className="try-on-size-inputs">
              <label>Height ({heightCm} cm)
                <input type="range" min="155" max="200" step="1" value={heightCm} onChange={e => setHeightCm(Number(e.target.value))} />
              </label>
              <div className="filters">
                {(['fitted', 'relaxed', 'oversized'] as SizePreference[]).map(pref => (
                  <button type="button" key={pref} aria-pressed={fitPref === pref} onClick={() => setFitPref(pref)}>{pref}</button>
                ))}
              </div>
              {sizeHint && <p className="try-on-size-note">{sizeHint.note}</p>}
            </div>
          </details>

          {colours.length > 1 && <div className="try-on-variant-group">
            <span className="mini">Colour</span>
            <div className="filters">
              {colours.map(c => <button type="button" key={c} aria-pressed={c === activeColour} onClick={() => { setSelectedColour(c); setSelectedVariantId(''); setBagNotice(''); setBagAdded(false); }}>{c}</button>)}
            </div>
          </div>}

          {storeMode !== 'preview' && hasAvailableStock ? <>
            <div className="try-on-variant-group">
              <span className="mini">Select size</span>
              <div className="filters">
                {colourVariants.map(v => (
                  <button
                    type="button"
                    key={v.id}
                    disabled={v.available < 1}
                    aria-pressed={selectedVariantId === v.id}
                    aria-label={v.size + (v.available ? '' : ' sold out')}
                    onClick={() => { setSelectedVariantId(v.id); setBagNotice(''); setBagAdded(false); }}
                  >{v.size}</button>
                ))}
              </div>
            </div>
            <button type="button" className="button red block" disabled={!selectedVariantId} onClick={addToBagFromTryOn}>
              Add to bag
            </button>
            {bagNotice && <p className="try-on-bag-notice" role="status">{bagNotice} {bagAdded && <Link className="underlined" href="/bag">View bag</Link>}</p>}
          </> : (
            <p className="try-on-bag-notice">
              {storeMode === 'preview' ? 'Checkout is in preview mode. Open the piece to view details.' : 'Preview listing — inventory is not open yet.'}
            </p>
          )}

          <Link className="button secondary block" href={'/shop/' + selected.slug}>Open product page</Link>
        </div>}
      </aside>
    </div>

    {savedLooks.length > 0 && <section className="try-on-saved-section" aria-labelledby="saved-looks-title">
      <div className="section-heading">
        <div><p className="mini">On this device</p><h2 id="saved-looks-title">Saved looks ({savedLooks.length})</h2></div>
        <p>Select up to two looks to compare side by side.</p>
      </div>
      <div className="try-on-saved-grid">
        {savedLooks.map(look => {
          const comparing = compareLookIds.includes(look.id);
          return <article key={look.id} className="try-on-saved-card" data-comparing={comparing}>
            <img src={look.previewDataUrl} alt={`Saved look wearing ${look.name}`} />
            <div className="try-on-saved-meta">
              <strong>{look.name}</strong>
              <small>{look.colour || look.collection}</small>
            </div>
            <div className="try-on-saved-actions">
              <button type="button" className="text-button" onClick={() => chooseProduct(look.slug)}>Try again</button>
              <button type="button" className="text-button" onClick={() => toggleCompareLook(look.id)}>{comparing ? 'Unselect' : 'Compare'}</button>
              <button type="button" className="text-button" onClick={() => deleteSavedLook(look.id)}>Remove</button>
            </div>
          </article>;
        })}
      </div>

      {comparedLooks.length === 2 && <div className="try-on-side-compare">
        <div className="try-on-side-compare-head">
          <h3>Side-by-side comparison</h3>
          <button type="button" className="text-button" onClick={() => setCompareLookIds([])}>Close compare</button>
        </div>
        <div className="try-on-side-compare-grid">
          {comparedLooks.map(look => <figure key={look.id}>
            <img src={look.previewDataUrl} alt={look.name} />
            <figcaption><strong>{look.name}</strong><Link className="underlined" href={'/shop/' + look.slug}>View piece</Link></figcaption>
          </figure>)}
        </div>
      </div>}
    </section>}

    {recommendations.length > 0 && <section className="try-on-recommendations" aria-labelledby="recommendations-title">
      <div className="section-heading"><div><p className="mini">Complete the fit</p><h2 id="recommendations-title">Layer the rest of the look</h2></div><p>Complementary pieces from the Tentoes collection.</p></div>
      <div className="try-on-recommendation-grid">
        {recommendations.map(product => <button type="button" key={product.id} onClick={() => chooseProduct(product.slug)}>
          <img src={product.image_url} alt="" loading="lazy" />
          <span>{product.name}</span>
        </button>)}
      </div>
    </section>}
  </div>;
}
