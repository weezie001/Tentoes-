'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { bagSnapshot, saveBag } from '@/components/bag';
import { DisplayPrice } from '@/components/store-currency';
import { resolveTryOn } from '@/lib/try-on';
import type { Product, StoreMode, Variant } from '@/lib/types';

export type ArchivePiece = { id: number; name: string; colour: string; image: string };

type RackItem = {
  id: string;
  slug?: string;
  name: string;
  collection: string;
  description: string;
  colour: string;
  image: string;
  isCutout: boolean;
  priceKobo?: number;
  variants: Variant[];
  tryOnEnabled: boolean;
};

type Props = {
  pieces?: ArchivePiece[];
  products?: Product[];
  storeMode?: StoreMode;
  compact?: boolean;
};

function normalizeItems(products?: Product[], pieces?: ArchivePiece[]): RackItem[] {
  if (products?.length) {
    return products.map(product => ({
      id: product.id,
      slug: product.slug,
      name: product.name,
      collection: product.collection,
      description: product.description,
      colour: product.variants[0]?.colour ?? product.collection,
      image: product.image_url,
      isCutout: product.image_url.includes('/media/reel-piece-') || product.image_url.endsWith('.png'),
      priceKobo: product.price_kobo,
      variants: product.variants,
      tryOnEnabled: resolveTryOn(product).enabled
    }));
  }
  return (pieces ?? []).map(item => ({
    id: String(item.id),
    name: item.name,
    collection: 'Project Worldwide archive',
    description: `${item.colour} · Campaign archive view from the Project Worldwide reel.`,
    colour: item.colour,
    image: item.image,
    isCutout: true,
    variants: [],
    tryOnEnabled: false
  }));
}

export function Rack({ pieces, products, storeMode = 'rehearsal', compact = false }: Props) {
  const items = useMemo(() => normalizeItems(products, pieces), [products, pieces]);
  const [selected, setSelected] = useState(Math.min(2, Math.max(0, items.length - 1)));
  const [inspecting, setInspecting] = useState(false);
  const [selectedColour, setSelectedColour] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [bagMessage, setBagMessage] = useState('');
  const [bagAdded, setBagAdded] = useState(false);

  const wallRef = useRef<HTMLDivElement>(null);
  const scrollRafRef = useRef<number | null>(null);
  const programmaticScrollRef = useRef(false);

  const safeIndex = Math.min(selected, Math.max(0, items.length - 1));
  const piece = items[safeIndex];

  const colours = useMemo(
    () => (piece ? Array.from(new Set(piece.variants.map(v => v.colour))) : []),
    [piece]
  );
  const activeColour = colours.includes(selectedColour) ? selectedColour : (colours[0] ?? piece?.colour ?? '');
  const colourVariants = useMemo(
    () => (piece ? piece.variants.filter(v => v.colour === activeColour) : []),
    [piece, activeColour]
  );
  const activeVariant = useMemo(() => {
    const exact = colourVariants.find(v => v.size === selectedSize);
    if (exact) return exact;
    return colourVariants.find(v => v.available > 0) ?? colourVariants[0] ?? null;
  }, [colourVariants, selectedSize]);

  const wearWith = useMemo(() => {
    if (!piece) return [];
    const different = items.filter(item => item.id !== piece.id && item.collection !== piece.collection);
    const fallback = items.filter(item => item.id !== piece.id);
    return (different.length >= 2 ? different : fallback).slice(0, 2);
  }, [items, piece]);

  const resetOptionState = useCallback((nextItem?: RackItem) => {
    setSelectedColour(nextItem?.variants[0]?.colour ?? '');
    const firstAvailable = nextItem?.variants.find(v => v.available > 0) ?? nextItem?.variants[0];
    setSelectedSize(firstAvailable?.size ?? '');
    setBagMessage('');
    setBagAdded(false);
  }, []);

  const centerHanger = useCallback((index: number, behavior: ScrollBehavior = 'smooth') => {
    const wall = wallRef.current;
    if (!wall) return;
    const buttons = wall.querySelectorAll<HTMLButtonElement>('.hanger');
    const target = buttons[index];
    if (!target) return;
    const targetLeft = target.offsetLeft - (wall.clientWidth - target.offsetWidth) / 2;
    programmaticScrollRef.current = true;
    wall.scrollTo({ left: Math.max(0, targetLeft), behavior });
    window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, 360);
  }, []);

  const selectIndex = useCallback((index: number, shouldCenter = false) => {
    const clamped = (index + items.length) % items.length;
    setSelected(clamped);
    resetOptionState(items[clamped]);
    if (shouldCenter) centerHanger(clamped, 'smooth');
  }, [items, resetOptionState, centerHanger]);

  const openPiece = useCallback((index: number) => {
    const clamped = (index + items.length) % items.length;
    setSelected(clamped);
    resetOptionState(items[clamped]);
    setInspecting(true);
  }, [items, resetOptionState]);

  const closeInspect = useCallback(() => {
    setInspecting(false);
    setBagMessage('');
    setBagAdded(false);
  }, []);

  useEffect(() => {
    if (!inspecting) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeInspect();
      else if (event.key === 'ArrowRight') selectIndex(safeIndex + 1, false);
      else if (event.key === 'ArrowLeft') selectIndex(safeIndex - 1, false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspecting, closeInspect, selectIndex, safeIndex]);

  useEffect(() => () => {
    if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
  }, []);

  function handleRailScroll() {
    if (inspecting || programmaticScrollRef.current) return;
    if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
    scrollRafRef.current = requestAnimationFrame(() => {
      const wall = wallRef.current;
      if (!wall || wall.scrollWidth <= wall.clientWidth + 8) return;
      const center = wall.scrollLeft + wall.clientWidth / 2;
      const buttons = wall.querySelectorAll<HTMLButtonElement>('.hanger');
      let bestIndex = safeIndex;
      let bestDist = Infinity;
      buttons.forEach((btn, idx) => {
        const mid = btn.offsetLeft + btn.offsetWidth / 2;
        const dist = Math.abs(mid - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestIndex = idx;
        }
      });
      if (bestIndex !== safeIndex) setSelected(bestIndex);
    });
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    const wall = wallRef.current;
    if (!wall || inspecting) return;
    if (wall.scrollWidth <= wall.clientWidth + 4) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    // Allow vertical scroll naturally unless Shift is held
    if (event.shiftKey) {
      event.preventDefault();
      wall.scrollLeft += event.deltaY;
    }
  }

  function addVariantToBag(variant: Variant | null, itemName: string) {
    if (!variant || variant.available < 1) {
      setBagMessage('This size is currently out of stock or in preview.');
      return;
    }
    const current = bagSnapshot();
    const inBag = current.find(entry => entry.variantId === variant.id);
    if ((inBag && inBag.quantity >= Math.min(variant.available, 10)) || (!inBag && current.length >= 20)) {
      setBagMessage('Your bag already contains the available quantity for this option.');
      return;
    }
    try {
      saveBag(
        inBag
          ? current.map(entry => (entry === inBag ? { ...entry, quantity: entry.quantity + 1 } : entry))
          : [...current, { variantId: variant.id, quantity: 1 }]
      );
      setBagAdded(true);
      setBagMessage(`Added ${itemName} (${variant.size}) to your bag.`);
    } catch {
      setBagMessage('Enable local storage to add items to your bag.');
    }
  }

  if (!piece) return null;

  return <div className={'showroom' + (compact ? ' showroom-compact' : '')} data-inspecting={inspecting}>
    <div className="showroom-inner">
      <div className="rack-stage-wrap">
        {/* Horizontal parting clothing rail */}
        <div
          className="rack-wall"
          ref={wallRef}
          onScroll={handleRailScroll}
          onWheel={handleWheel}
          aria-hidden={inspecting}
        >
          <div className="rail" aria-label="Tentoes hanging clothing rack">
            {items.map((item, index) => {
              const distance = Math.abs(index - safeIndex);
              const side = index < safeIndex ? 'left' : index > safeIndex ? 'right' : 'center';
              return <button
                type="button"
                className="hanger"
                key={item.id}
                tabIndex={inspecting ? -1 : 0}
                data-distance={Math.min(distance, 3)}
                data-side={side}
                data-cutout={item.isCutout}
                aria-label={`${item.name} — click to open details`}
                aria-pressed={safeIndex === index}
                onFocus={() => setSelected(index)}
                onPointerEnter={event => {
                  if (event.pointerType === 'mouse' && !inspecting) setSelected(index);
                }}
                onClick={() => {
                  if (safeIndex === index) openPiece(index);
                  else {
                    setSelected(index);
                    // On mouse click, open immediately like the boutique rail; on touch, first tap focuses & second tap opens
                    if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
                      openPiece(index);
                    } else {
                      centerHanger(index, 'smooth');
                    }
                  }
                }}
              >
                <span className="hanger-tag" aria-hidden="true">
                  {typeof item.priceKobo === 'number' ? <DisplayPrice kobo={item.priceKobo} /> : String(index + 1).padStart(2, '0')}
                </span>
                <span className="hook" aria-hidden="true" />
                <span className="hanger-body">
                  <img src={item.image} alt="" width="280" height="320" draggable={false} loading={index < 6 ? 'eager' : 'lazy'} />
                </span>
              </button>;
            })}
          </div>
        </div>

        {/* Seamless in-place side-opening detail stage */}
        <div className="rack-inspect" aria-hidden={!inspecting}>
          <button
            type="button"
            className="rack-inspect-arrow rack-inspect-prev"
            tabIndex={inspecting ? 0 : -1}
            onClick={() => selectIndex(safeIndex - 1, false)}
            aria-label="Previous piece"
          >‹</button>

          <div className="rack-inspect-grid">
            <div className="rack-inspect-media" data-cutout={piece.isCutout}>
              <span className="rack-inspect-hook" aria-hidden="true" />
              <img key={piece.id} src={piece.image} alt={piece.name} width="460" height="520" />
            </div>

            <div className="rack-inspect-panel">
              <div className="rack-inspect-top">
                <span className="mini">{piece.collection}</span>
                <button
                  type="button"
                  className="rack-inspect-close"
                  tabIndex={inspecting ? 0 : -1}
                  onClick={closeInspect}
                  aria-label="Back to rack"
                >Close ×</button>
              </div>

              <h3>{piece.name}</h3>
              {typeof piece.priceKobo === 'number' && storeMode !== 'preview' && (
                <p className="rack-inspect-price"><DisplayPrice kobo={piece.priceKobo} /></p>
              )}
              <p className="rack-inspect-desc">{piece.description}</p>

              {colours.length > 1 && <div className="rack-inspect-group">
                <span className="mini">Colour</span>
                <div className="filters">
                  {colours.map(c => (
                    <button
                      type="button"
                      key={c}
                      tabIndex={inspecting ? 0 : -1}
                      aria-pressed={activeColour === c}
                      onClick={() => { setSelectedColour(c); setBagMessage(''); setBagAdded(false); }}
                    >{c}</button>
                  ))}
                </div>
              </div>}

              {colourVariants.length > 0 && <div className="rack-inspect-group">
                <span className="mini">Size</span>
                <div className="filters">
                  {colourVariants.map(variant => (
                    <button
                      type="button"
                      key={variant.id}
                      tabIndex={inspecting ? 0 : -1}
                      aria-pressed={activeVariant?.id === variant.id}
                      onClick={() => { setSelectedSize(variant.size); setBagMessage(''); setBagAdded(false); }}
                    >{variant.size}{variant.available < 1 ? ' · preview' : ''}</button>
                  ))}
                </div>
              </div>}

              <div className="rack-inspect-ctas">
                {piece.slug && storeMode !== 'preview' && activeVariant && activeVariant.available > 0 ? (
                  <button
                    type="button"
                    className="button light block"
                    tabIndex={inspecting ? 0 : -1}
                    onClick={() => addVariantToBag(activeVariant, piece.name)}
                  >Add to bag · {activeVariant.size}</button>
                ) : piece.slug ? (
                  <Link className="button light block" tabIndex={inspecting ? 0 : -1} href={'/shop/' + piece.slug}>
                    View in collection
                  </Link>
                ) : null}

                {piece.slug && piece.tryOnEnabled && (
                  <Link
                    className="button secondary block"
                    tabIndex={inspecting ? 0 : -1}
                    href={'/shop/' + encodeURIComponent(piece.slug) + '?tryon=1#try-on'}
                  >Try this piece on</Link>
                )}
              </div>

              {bagMessage && (
                <p className="rack-inspect-notice" role="status">
                  {bagMessage} {bagAdded && <Link className="underlined" href="/bag">View bag</Link>}
                </p>
              )}

              {wearWith.length > 0 && <div className="rack-wear-with">
                <span className="mini">Wear it with</span>
                <div className="rack-wear-list">
                  {wearWith.map(match => {
                    const matchIdx = items.findIndex(i => i.id === match.id);
                    const quickVariant = match.variants.find(v => v.available > 0) ?? null;
                    return <div key={match.id} className="rack-wear-item">
                      <button
                        type="button"
                        className="rack-wear-jump"
                        tabIndex={inspecting ? 0 : -1}
                        onClick={() => openPiece(matchIdx)}
                      >
                        <img src={match.image} alt="" width="48" height="48" loading="lazy" />
                        <span>
                          <strong>{match.name}</strong>
                          <small>{typeof match.priceKobo === 'number' ? <DisplayPrice kobo={match.priceKobo} /> : match.colour}</small>
                        </span>
                      </button>
                      {quickVariant && storeMode !== 'preview' ? (
                        <button
                          type="button"
                          className="rack-wear-add"
                          tabIndex={inspecting ? 0 : -1}
                          aria-label={`Quick add ${match.name}`}
                          onClick={() => addVariantToBag(quickVariant, match.name)}
                        >+</button>
                      ) : (
                        <button
                          type="button"
                          className="rack-wear-add"
                          tabIndex={inspecting ? 0 : -1}
                          aria-label={`Inspect ${match.name}`}
                          onClick={() => openPiece(matchIdx)}
                        >→</button>
                      )}
                    </div>;
                  })}
                </div>
              </div>}

              {piece.slug && (
                <div className="rack-inspect-foot">
                  <span>{piece.name}</span>
                  <Link className="underlined" tabIndex={inspecting ? 0 : -1} href={'/shop/' + piece.slug}>View in the shop</Link>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            className="rack-inspect-arrow rack-inspect-next"
            tabIndex={inspecting ? 0 : -1}
            onClick={() => selectIndex(safeIndex + 1, false)}
            aria-label="Next piece"
          >›</button>
        </div>
      </div>

      {/* Bottom rack bar */}
      <div className="rack-console">
        <div className="rack-selection" aria-live="polite">
          <span className="mini">{piece.collection}</span>
          <strong>
            {piece.name}
            {typeof piece.priceKobo === 'number' && storeMode !== 'preview' && (
              <> · <DisplayPrice kobo={piece.priceKobo} /></>
            )}
          </strong>
        </div>
        <div className="rack-actions">
          <button type="button" className="step" onClick={() => selectIndex(safeIndex - 1, !inspecting)} aria-label="Previous garment">−</button>
          <button type="button" className="step" onClick={() => selectIndex(safeIndex + 1, !inspecting)} aria-label="Next garment">+</button>
          <button
            type="button"
            className="button light small"
            onClick={() => (inspecting ? closeInspect() : openPiece(safeIndex))}
          >{inspecting ? 'Back to rail' : 'Inspect piece'}</button>
        </div>
      </div>
    </div>
  </div>;
}
