'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bagSnapshot, saveBag } from '@/components/bag';
import { DisplayPrice } from '@/components/store-currency';
import { TryOnSilhouette } from '@/components/try-on-silhouette';
import { tryOnBuilds, tryOnSlots, type Product, type StoreMode, type TryOnBuild, type TryOnJobStatus, type TryOnProviderId, type TryOnSlot } from '@/lib/types';
import { describeSizeFit, resolveTryOn, suggestSize, tryOnPhotoGuide, tryOnSlotLabel, type SizePreference } from '@/lib/try-on';

const samplePhoto = '/media/campaign/charcoal-portrait.webp';
const looksStorageKey = 'tentoes.tryon.looks.v3';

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
  size: string;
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
    if (!ctx) throw new Error('Browser canvas is unavailable.');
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
      canvas.toBlob(
        result => (result ? resolve(result) : reject(new Error('Could not encode image.'))),
        'image/jpeg',
        0.9
      );
    });
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const warnings: string[] = [];
    const portrait = height >= width * 0.9;
    if (img.naturalWidth < 420 || img.naturalHeight < 420) {
      warnings.push('Low resolution photo — a sharper shot keeps Tentoes graphics crisp.');
    }
    if ((slot === 'lower_body' || slot === 'full_body') && !portrait) {
      warnings.push('Use a vertical full-body photo so legs, waist, and length match your selected size.');
    }
    const lighting: PhotoCheck['lighting'] = avgLum < 52 ? 'dim' : avgLum > 228 ? 'bright' : 'good';
    if (lighting === 'dim') warnings.push('Photo looks dark — brighter front lighting gives realistic fabric folds.');
    if (lighting === 'bright') warnings.push('Photo looks overexposed — softer light preserves fabric colour.');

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
  const initialSlot = initialProduct ? resolveTryOn(initialProduct).slot : 'upper_body';

  const [slotFilter, setSlotFilter] = useState<TryOnSlot | 'all'>('all');
  const [selectedSlug, setSelectedSlug] = useState(initialProduct?.slug ?? '');
  const [selectedColour, setSelectedColour] = useState(initialColour ?? initialProduct?.variants[0]?.colour ?? '');
  const [selectedSize, setSelectedSize] = useState(initialProduct?.variants[0]?.size ?? 'M');

  const [heightCm, setHeightCm] = useState(176);
  const [build, setBuild] = useState<TryOnBuild>('regular');
  const [fitPref, setFitPref] = useState<SizePreference>('relaxed');

  const [originalPhoto, setOriginalPhoto] = useState<string | null>(null);
  const [basePhoto, setBasePhoto] = useState<string | null>(null);
  const [baseBlob, setBaseBlob] = useState<Blob | null>(null);
  const [usingSample, setUsingSample] = useState(false);
  const [photoLabel, setPhotoLabel] = useState('');
  const [photoCheck, setPhotoCheck] = useState<PhotoCheck | null>(null);
  const [showGuideOverlay, setShowGuideOverlay] = useState(true);
  const [consent, setConsent] = useState(false);

  const [job, setJob] = useState<TryOnJobResponse | null>(null);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState(
    aiEnabled
      ? 'Pick a garment type, piece, and size, then upload a photo matching the silhouette guide.'
      : 'AI Try-On is currently paused by Tentoes staff.'
  );
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareSplit, setCompareSplit] = useState(50);
  const [outfitStack, setOutfitStack] = useState<{ slug: string; name: string; size: string; slot: TryOnSlot }[]>([]);

  const [bagNotice, setBagNotice] = useState('');
  const [bagAdded, setBagAdded] = useState(false);
  const [savedLooks, setSavedLooks] = useState<SavedLook[]>([]);
  const [compareLookIds, setCompareLookIds] = useState<string[]>([]);

  const pollAbortRef = useRef<number>(0);

  const selected = products.find(p => p.slug === selectedSlug) ?? products[0];
  const resolved = selected ? resolveTryOn(selected) : null;
  const activeGuide = slotFilter !== 'all' && (!resolved || resolved.slot !== slotFilter)
    ? tryOnPhotoGuide(slotFilter)
    : (resolved?.guide ?? tryOnPhotoGuide(initialSlot));

  const visibleProducts = useMemo(() => {
    if (slotFilter === 'all') return products;
    return products.filter(p => resolveTryOn(p).slot === slotFilter);
  }, [products, slotFilter]);

  const colours = useMemo(
    () => (selected ? Array.from(new Set(selected.variants.map(v => v.colour))) : []),
    [selected]
  );
  const activeColour = colours.includes(selectedColour) ? selectedColour : (colours[0] ?? '');
  const colourVariants = useMemo(
    () => (selected ? selected.variants.filter(v => v.colour === activeColour) : []),
    [selected, activeColour]
  );
  const sizes = useMemo(() => Array.from(new Set(colourVariants.map(v => v.size))), [colourVariants]);
  const activeSize = sizes.includes(selectedSize) ? selectedSize : (sizes[0] ?? 'M');
  const activeVariant = colourVariants.find(v => v.size === activeSize) ?? null;

  const sizeHint = useMemo(
    () => suggestSize(colourVariants, heightCm, fitPref, build),
    [colourVariants, heightCm, fitPref, build]
  );
  const fitProfile = useMemo(
    () => describeSizeFit(resolved?.slot ?? 'upper_body', resolved?.fit ?? 'regular', activeSize, heightCm, build),
    [resolved, activeSize, heightCm, build]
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

  const previewReady = job?.status === 'ready' && job.productSlug === selected?.slug && (job.size ?? activeSize) === activeSize;
  const liveResultUrl = previewReady && job?.liveAi && job.resultUrl ? job.resultUrl : null;
  const hasPhoto = Boolean(basePhoto);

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

  function selectSlot(slot: TryOnSlot | 'all') {
    setSlotFilter(slot);
    if (slot === 'all') return;
    const match = products.find(p => resolveTryOn(p).slot === slot && resolveTryOn(p).enabled)
      ?? products.find(p => resolveTryOn(p).slot === slot);
    if (match) chooseProduct(match.slug);
    else {
      setJob(null);
      setStatus(`No ${tryOnSlotLabel(slot).toLowerCase()} pieces are published yet. Add one in Staff Catalogue with the ${tryOnSlotLabel(slot)} slot.`);
    }
  }

  function chooseProduct(slug: string) {
    pollAbortRef.current += 1;
    const next = products.find(p => p.slug === slug);
    setSelectedSlug(slug);
    const nextColour = next?.variants[0]?.colour ?? '';
    const nextSize = next?.variants[0]?.size ?? 'M';
    setSelectedColour(nextColour);
    setSelectedSize(nextSize);
    setBagNotice('');
    setBagAdded(false);
    setProcessing(false);
    setJob(null);
    setCompareOpen(false);
    if (next) {
      const info = resolveTryOn(next);
      setStatus(
        info.enabled
          ? `Selected ${next.name} (${info.guide.title}). Pick your size and upload a photo matching the silhouette.`
          : 'This listing needs an individual product photo before AI Try-On can swap it.'
      );
    }
  }

  function chooseSize(size: string) {
    setSelectedSize(size);
    setBagNotice('');
    setBagAdded(false);
    setCompareOpen(false);
    if (job && job.size !== size) {
      setJob(null);
      setStatus(`Switched to Size ${size}. Generate again to see how Size ${size} fits on your photo.`);
    }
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
      const processed = await preprocessUpload(file, activeGuide.slot);
      pollAbortRef.current += 1;
      setOriginalPhoto(processed.dataUrl);
      setBasePhoto(processed.dataUrl);
      setBaseBlob(processed.blob);
      setUsingSample(false);
      setPhotoLabel(file.name);
      setPhotoCheck(processed.check);
      setShowGuideOverlay(false);
      setConsent(false);
      setOutfitStack([]);
      setJob(null);
      setCompareOpen(false);
      setStatus(
        processed.check.warnings.length
          ? 'Photo loaded with framing tips below. Tick privacy consent to generate your Size ' + activeSize + ' fit.'
          : 'Photo ready and EXIF stripped. Tick privacy consent and generate your Size ' + activeSize + ' try-on.'
      );
    } catch {
      setStatus('Could not read that image. Try a standard JPEG, PNG, or WebP photo.');
    } finally {
      event.target.value = '';
    }
  }

  function useSamplePortrait() {
    pollAbortRef.current += 1;
    setOriginalPhoto(samplePhoto);
    setBasePhoto(samplePhoto);
    setBaseBlob(null);
    setUsingSample(true);
    setPhotoLabel('Tentoes sample portrait');
    setPhotoCheck(null);
    setShowGuideOverlay(false);
    setConsent(true);
    setOutfitStack([]);
    setJob(null);
    setCompareOpen(false);
    setStatus('Sample photo loaded. Generate Size ' + activeSize + ' try-on to test the pipeline.');
  }

  function clearPhoto() {
    pollAbortRef.current += 1;
    setOriginalPhoto(null);
    setBasePhoto(null);
    setBaseBlob(null);
    setUsingSample(false);
    setPhotoLabel('');
    setPhotoCheck(null);
    setShowGuideOverlay(true);
    setOutfitStack([]);
    setJob(null);
    setCompareOpen(false);
    setStatus('Photo cleared. Follow the silhouette guide to upload or capture a new shot.');
  }

  async function renderExportCanvas(options: { branded?: boolean; width?: number; height?: number } = {}): Promise<HTMLCanvasElement> {
    const src = liveResultUrl || basePhoto;
    if (!src) throw new Error('No image available.');
    const targetW = options.width ?? 900;
    const targetH = options.height ?? 1125;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, targetW, targetH);

    const img = await loadImageElement(src);
    const scaleCover = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
    const dw = img.naturalWidth * scaleCover;
    const dh = img.naturalHeight * scaleCover;
    const dx = (targetW - dw) / 2;
    const dy = (targetH - dh) * 0.35;
    ctx.drawImage(img, dx, dy, dw, dh);

    if (options.branded && selected) {
      const grad = ctx.createLinearGradient(0, targetH * 0.72, 0, targetH);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, targetH * 0.72, targetW, targetH * 0.28);

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(targetW * 0.022)}px monospace`;
      ctx.fillText(`TENTOES NETWORK WORLDWIDE  /  SIZE ${activeSize}`, targetW * 0.055, targetH * 0.89);

      ctx.font = `700 ${Math.round(targetW * 0.05)}px sans-serif`;
      ctx.fillText(selected.name.toUpperCase().slice(0, 32), targetW * 0.055, targetH * 0.945);
    }

    return canvas;
  }

  async function generateTryOn() {
    if (!selected || !resolved) return;
    if (!aiEnabled) {
      setStatus('AI Try-On is currently paused by Tentoes staff.');
      return;
    }
    if (!resolved.enabled) {
      setStatus('This piece needs an individual garment reference photo first.');
      return;
    }
    if (!hasPhoto) {
      setStatus(`Upload or take a ${activeGuide.title.toLowerCase()} first (or click Use sample photo).`);
      return;
    }
    if (!consent) {
      setStatus('Tick the privacy consent checkbox before generating your try-on image.');
      return;
    }

    const token = ++pollAbortRef.current;
    setProcessing(true);
    setShowGuideOverlay(false);
    setBagNotice('');
    setBagAdded(false);
    setStatus(
      liveAi
        ? `Generating Size ${activeSize} ${selected.name} on your photo (changing ${tryOnSlotLabel(resolved.slot).toLowerCase()} only)…`
        : `Checking Size ${activeSize} try-on job pipeline…`
    );

    try {
      const form = new FormData();
      form.set('productSlug', selected.slug);
      if (activeColour) form.set('colour', activeColour);
      form.set('size', activeSize);
      form.set('heightCm', String(heightCm));
      form.set('build', build);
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
        setStatus(data.error || 'Could not start AI try-on generation.');
        return;
      }

      let current = data.job;
      setJob(current);

      let attempts = 0;
      while ((current.status === 'queued' || current.status === 'processing') && attempts < 45) {
        if (token !== pollAbortRef.current) return;
        setStatus(current.status === 'queued' ? 'Queued for AI image generation…' : `Swapping ${tryOnSlotLabel(resolved.slot).toLowerCase()} in Size ${activeSize}…`);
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
        if (current.liveAi && current.resultUrl) {
          setStatus(
            current.cacheHit
              ? `Instant cached Size ${activeSize} look ready. Switch sizes to compare, or add straight to bag.`
              : `Size ${activeSize} AI image ready — only your ${tryOnSlotLabel(resolved.slot).toLowerCase()} changed.`
          );
        } else {
          setStatus(`Pipeline verified for Size ${activeSize} (${current.fitSummary}). Add GEMINI_API_KEY or OPENAI_API_KEY in Cloudflare secrets to enable live photorealistic generation.`);
        }
      } else if (current.status === 'failed') {
        setStatus(current.error || 'AI generation failed. Try a clearer photo matching the silhouette guide.');
      } else {
        setStatus('Generation is taking longer than expected. Please retry in a moment.');
      }
    } catch {
      if (token !== pollAbortRef.current) return;
      setProcessing(false);
      setStatus('Network issue while reaching Try-On Studio. Please retry.');
    }
  }

  async function layerNextPiece() {
    if (!liveResultUrl || !selected || !resolved) return;
    try {
      const response = await fetch(liveResultUrl);
      const blob = await response.blob();
      const canvas = await renderExportCanvas({ width: 960, height: 1200 });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      setBasePhoto(dataUrl);
      setBaseBlob(blob);
      setUsingSample(false);
      setOutfitStack(prev => {
        const filtered = prev.filter(item => item.slot !== resolved.slot);
        return [...filtered, { slug: selected.slug, name: selected.name, size: activeSize, slot: resolved.slot }];
      });
      setJob(null);
      setCompareOpen(false);
      setStatus(`Locked ${selected.name} (Size ${activeSize}) onto your look. Pick another garment type to layer on top.`);
    } catch {
      setStatus('Could not lock this generated look. Please retry.');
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
    setStatus('Returned to your original uploaded photo.');
  }

  async function saveLook() {
    if (!selected || !liveResultUrl) return;
    try {
      const canvas = await renderExportCanvas({ width: 420, height: 525 });
      const thumb = canvas.toDataURL('image/jpeg', 0.8);
      const entry: SavedLook = {
        id: `${selected.slug}-${activeSize}-${Date.now()}`,
        slug: selected.slug,
        name: selected.name,
        collection: selected.collection,
        colour: activeColour,
        size: activeSize,
        previewDataUrl: thumb,
        outfitSlugs: [...outfitStack.map(o => o.slug), selected.slug],
        savedAt: Date.now()
      };
      const next = [entry, ...savedLooks.filter(item => !(item.slug === selected.slug && item.size === activeSize))].slice(0, 6);
      setSavedLooks(next);
      window.localStorage.setItem(looksStorageKey, JSON.stringify(next));
      setStatus(`Saved ${selected.name} (Size ${activeSize}) to Saved Looks below — save another size to compare side by side.`);
    } catch {
      setStatus('Your browser blocked local saving. You can still download the look card.');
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
    if (!selected || !liveResultUrl) return;
    try {
      const canvas = await renderExportCanvas({ branded: true, width: 1080, height: 1350 });
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `tentoes-${selected.slug}-size-${activeSize.toLowerCase()}.png`;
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
    const text = `My Tentoes try-on look: ${selected.name} (Size ${activeSize})`;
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
    if (!selected || !activeVariant || activeVariant.available < 1) {
      setBagNotice('This size is currently unavailable for checkout.');
      return;
    }
    const items = bagSnapshot();
    const inBag = items.find(item => item.variantId === activeVariant.id);
    if ((inBag && inBag.quantity >= Math.min(activeVariant.available, 10)) || (!inBag && items.length >= 20)) {
      setBagNotice('Your bag already holds the available quantity for this option.');
      return;
    }
    try {
      saveBag(
        inBag
          ? items.map(item => (item === inBag ? { ...item, quantity: item.quantity + 1 } : item))
          : [...items, { variantId: activeVariant.id, quantity: 1 }]
      );
      setBagAdded(true);
      setBagNotice(`Added ${selected.name} (Size ${activeVariant.size}) to your bag.`);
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

  const comparedLooks = savedLooks.filter(look => compareLookIds.includes(look.id));

  return <div className="try-on-studio">
    <div className="try-on-layout">
      <section className="try-on-stage-panel" aria-labelledby="try-on-preview-title">
        <div className="try-on-stage-heading">
          <div>
            <p className="mini">{providerLabel}{job?.cacheHit ? ' · Cached' : ''}</p>
            <h2 id="try-on-preview-title">
              {liveResultUrl ? `Size ${activeSize} AI Fit` : hasPhoto ? 'Your photo' : activeGuide.title}
            </h2>
          </div>
          <span className="try-on-status" data-ready={Boolean(liveResultUrl)}>
            {processing ? 'Generating' : liveResultUrl ? `AI · ${activeSize}` : previewReady ? 'Key Needed' : activeGuide.shortLabel}
          </span>
        </div>

        {outfitStack.length > 0 && <div className="try-on-outfit-bar">
          <span className="mini">Layered outfit:</span>
          {outfitStack.map(item => <span key={item.slot} className="try-on-pill">{tryOnSlotLabel(item.slot)}: {item.name} ({item.size})</span>)}
          <button type="button" className="text-button" onClick={resetOutfitLayers}>Reset layers</button>
        </div>}

        <div className="try-on-stage" data-processing={processing}>
          {hasPhoto && basePhoto ? (
            <>
              <img className="try-on-person" src={compareOpen && originalPhoto ? originalPhoto : basePhoto} alt={photoLabel} />
              {showGuideOverlay && !liveResultUrl && <TryOnSilhouette guide={activeGuide} overlay />}
            </>
          ) : (
            <TryOnSilhouette guide={activeGuide} />
          )}

          {/* Live photorealistic AI generated image */}
          {liveResultUrl && selected && <div
            className="try-on-after-layer"
            style={compareOpen ? { clipPath: `inset(0 0 0 ${compareSplit}%)` } : undefined}
          >
            <img className="try-on-person try-on-ai-result" src={liveResultUrl} alt={`AI generated look wearing ${selected.name} in Size ${activeSize}`} />
          </div>}

          {compareOpen && liveResultUrl && <div className="try-on-divider" style={{ left: `${compareSplit}%` }} aria-hidden="true">
            <span>ORIGINAL</span><span>SIZE {activeSize}</span>
          </div>}

          {/* Rehearsal notice when no live AI key is connected yet (NO pasted 2D sticker) */}
          {previewReady && !liveResultUrl && selected && <div className="try-on-pending try-on-live-needed">
            <span>LIVE AI IMAGE GENERATOR NOT CONNECTED YET</span>
            <strong>{selected.name} · Size {activeSize}</strong>
            <small>{fitProfile.summary}. {activeGuide.replaceRule}</small>
            <small>Add <code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code> in Cloudflare Worker secrets to generate the photorealistic clothing-swap image here.</small>
          </div>}

          {selected && resolved && !resolved.enabled && <div className="try-on-pending">
            <span>INDIVIDUAL GARMENT PHOTO NEXT</span>
            <strong>{selected.name}</strong>
            <small>Upload a clean single-item product photo in Staff Admin to enable AI Try-On for this listing.</small>
          </div>}

          <div className="try-on-stage-label">
            <span>{processing ? 'REPLACING APPAREL ONLY' : liveResultUrl ? `SIZE ${activeSize} / AI GENERATED` : activeGuide.shortLabel.toUpperCase()}</span>
            <strong>{selected?.name}</strong>
          </div>
        </div>

        <div className="try-on-guide-card">
          <div className="try-on-guide-head">
            <strong>{activeGuide.title}</strong>
            {hasPhoto && !liveResultUrl && <button type="button" className="text-button" onClick={() => setShowGuideOverlay(v => !v)}>
              {showGuideOverlay ? 'Hide silhouette guide' : 'Show silhouette guide'}
            </button>}
          </div>
          <p>{activeGuide.instruction}</p>
          <p className="try-on-replace-rule">{activeGuide.replaceRule}</p>
          <ul>{activeGuide.tips.map(tip => <li key={tip}>{tip}</li>)}</ul>
        </div>

        <p className="try-on-status-copy" role="status" aria-live="polite">{status}</p>

        {compareOpen && liveResultUrl && <div className="try-on-compare-slider">
          <label>Original vs. Size {activeSize} split ({compareSplit}%)
            <input type="range" min="5" max="95" step="1" value={compareSplit} onChange={e => setCompareSplit(Number(e.target.value))} />
          </label>
        </div>}

        <div className="button-row try-on-actions">
          <button type="button" className="button light" onClick={generateTryOn} disabled={processing || !aiEnabled || !resolved?.enabled || !hasPhoto}>
            {processing ? `Generating Size ${activeSize}…` : liveResultUrl ? `Regenerate Size ${activeSize}` : `Generate Size ${activeSize} Try-On`}
          </button>
          <button type="button" className="button secondary" onClick={() => setCompareOpen(v => !v)} disabled={!liveResultUrl}>
            {compareOpen ? 'Hide compare' : 'Before / After'}
          </button>
          <button type="button" className="button secondary" onClick={layerNextPiece} disabled={!liveResultUrl}>
            Layer next piece
          </button>
        </div>

        <div className="button-row try-on-secondary-actions">
          <button type="button" className="button secondary" onClick={saveLook} disabled={!liveResultUrl}>Save Size {activeSize} look</button>
          <button type="button" className="button secondary" onClick={downloadLookCard} disabled={!liveResultUrl}>Download card</button>
          <button type="button" className="button secondary" onClick={shareLook} disabled={!selected}>Share link</button>
        </div>
      </section>

      <aside className="try-on-controls-panel" aria-label="Try-On controls">
        <div className="try-on-step"><span>01</span><div><h3>Garment type, piece &amp; size</h3><p>Choose what you want to swap and pick the exact size to generate.</p></div></div>
        <div className="filters try-on-categories" aria-label="Filter by garment type">
          <button type="button" aria-pressed={slotFilter === 'all'} onClick={() => selectSlot('all')}>All</button>
          {tryOnSlots.map(slot => (
            <button type="button" key={slot} aria-pressed={slotFilter === slot} onClick={() => selectSlot(slot)}>
              {tryOnSlotLabel(slot)}
            </button>
          ))}
        </div>

        {visibleProducts.length > 0 ? <div className="try-on-product-list">
          {visibleProducts.map(product => {
            const info = resolveTryOn(product);
            return <button type="button" className="try-on-product" key={product.id} aria-pressed={product.slug === selected?.slug} onClick={() => chooseProduct(product.slug)}>
              <span className="try-on-product-image"><img src={product.image_url} alt="" loading="lazy" /></span>
              <span>
                <strong>{product.name}</strong>
                <small>{info.enabled ? tryOnSlotLabel(info.slot) : 'Single-item photo pending'}</small>
              </span>
            </button>;
          })}
        </div> : <p className="try-on-bag-notice">No pieces published in this garment type yet. Staff can assign the {slotFilter !== 'all' ? tryOnSlotLabel(slotFilter) : ''} slot in Admin Catalogue.</p>}

        {selected && <div className="try-on-size-panel">
          {colours.length > 1 && <div className="try-on-variant-group">
            <span className="mini">Colour</span>
            <div className="filters">
              {colours.map(c => <button type="button" key={c} aria-pressed={c === activeColour} onClick={() => { setSelectedColour(c); setJob(null); setBagNotice(''); setBagAdded(false); }}>{c}</button>)}
            </div>
          </div>}

          <div className="try-on-variant-group">
            <span className="mini">Select size to generate</span>
            <div className="filters">
              {sizes.map(size => {
                const variant = colourVariants.find(v => v.size === size);
                return <button
                  type="button"
                  key={size}
                  aria-pressed={activeSize === size}
                  onClick={() => chooseSize(size)}
                >{size}{variant && variant.available < 1 ? ' · preview' : ''}</button>;
              })}
            </div>
          </div>

          <p className="try-on-fit-badge"><strong>{fitProfile.summary}</strong></p>

          <details className="try-on-size-helper">
            <summary>Tune body height &amp; build ({heightCm} cm · {build}){sizeHint ? ` — Suggested: ${sizeHint.size}` : ''}</summary>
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
        </div>}

        <div className="try-on-step"><span>02</span><div><h3>Upload photo ({activeGuide.title})</h3><p>Match the silhouette on the left. EXIF metadata is stripped automatically.</p></div></div>
        <div className="try-on-upload-row">
          <label className="try-on-upload button light">
            <span>{hasPhoto ? 'Replace photo' : 'Upload photo'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
          </label>
          <label className="try-on-upload button secondary">
            <span>Take photo</span>
            <input type="file" accept="image/*" capture={activeGuide.cameraFacing} onChange={choosePhoto} />
          </label>
        </div>
        <div className="try-on-photo-links">
          {!usingSample && <button type="button" className="text-button" onClick={useSamplePortrait}>Use sample photo</button>}
          {hasPhoto && <button type="button" className="text-button" onClick={clearPhoto}>Clear photo &amp; view silhouette</button>}
        </div>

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
          <span>Use my photo only to generate this Size {activeSize} preview (temporary files expire within 24 hours).</span>
        </label>

        <div className="try-on-step"><span>03</span><div><h3>Buy Size {activeSize}</h3><p>Add the exact size you tried straight to your Tentoes bag.</p></div></div>
        {selected && <div className="try-on-shop-box">
          <div className="try-on-shop-head">
            <strong>{selected.name} · {activeSize}</strong>
            {storeMode !== 'preview' && <span className="try-on-price"><DisplayPrice kobo={selected.price_kobo} /></span>}
          </div>

          {storeMode !== 'preview' && activeVariant && activeVariant.available > 0 ? <>
            <button type="button" className="button red block" onClick={addToBagFromTryOn}>
              Add Size {activeSize} to bag
            </button>
            {bagNotice && <p className="try-on-bag-notice" role="status">{bagNotice} {bagAdded && <Link className="underlined" href="/bag">View bag</Link>}</p>}
          </> : (
            <p className="try-on-bag-notice">
              {storeMode === 'preview' ? 'Checkout is in preview mode. Open the piece to view details.' : `Size ${activeSize} is currently a preview listing / out of stock.`}
            </p>
          )}

          <Link className="button secondary block" href={'/shop/' + selected.slug}>Open product page</Link>
        </div>}
      </aside>
    </div>

    {savedLooks.length > 0 && <section className="try-on-saved-section" aria-labelledby="saved-looks-title">
      <div className="section-heading">
        <div><p className="mini">Compare sizes &amp; pieces</p><h2 id="saved-looks-title">Saved looks ({savedLooks.length})</h2></div>
        <p>Select up to two looks (e.g. Size M vs Size XL) to compare side by side.</p>
      </div>
      <div className="try-on-saved-grid">
        {savedLooks.map(look => {
          const comparing = compareLookIds.includes(look.id);
          return <article key={look.id} className="try-on-saved-card" data-comparing={comparing}>
            <img src={look.previewDataUrl} alt={`Saved look wearing ${look.name} in Size ${look.size}`} />
            <div className="try-on-saved-meta">
              <strong>{look.name} · Size {look.size}</strong>
              <small>{look.colour || look.collection}</small>
            </div>
            <div className="try-on-saved-actions">
              <button type="button" className="text-button" onClick={() => { chooseProduct(look.slug); setSelectedSize(look.size); }}>Load</button>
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
            <img src={look.previewDataUrl} alt={`${look.name} Size ${look.size}`} />
            <figcaption><strong>{look.name} · Size {look.size}</strong><Link className="underlined" href={'/shop/' + look.slug}>View piece</Link></figcaption>
          </figure>)}
        </div>
      </div>}
    </section>}

    {recommendations.length > 0 && <section className="try-on-recommendations" aria-labelledby="recommendations-title">
      <div className="section-heading"><div><p className="mini">Complete the fit</p><h2 id="recommendations-title">Try another garment type</h2></div><p>Swap tops, bottoms, headwear, or sets on your photo.</p></div>
      <div className="try-on-recommendation-grid">
        {recommendations.map(product => <button type="button" key={product.id} onClick={() => chooseProduct(product.slug)}>
          <img src={product.image_url} alt="" loading="lazy" />
          <span>{product.name}</span>
        </button>)}
      </div>
    </section>}
  </div>;
}
