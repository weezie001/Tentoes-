'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Variant } from '@/lib/types';
import { bagSnapshot, saveBag } from './bag';

export function ProductOptions({ variants }: { variants: Variant[] }) {
  const colours = Array.from(new Set(variants.map(variant => variant.colour)));
  const [colour, setColour] = useState(colours[0] ?? '');
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');
  const [added, setAdded] = useState(false);
  function add() {
    const option = variants.find(item => item.id === selected);
    if (!option || option.available < 1) return;
    const items = bagSnapshot();
    const inBag = items.find(item => item.variantId === selected);
    if ((inBag && inBag.quantity >= Math.min(option.available, 10)) || (!inBag && items.length >= 20)) {
      setMessage('Your bag already contains the available quantity for this option or is full.');
      return;
    }
    try {
      saveBag(inBag ? items.map(item => item === inBag ? { ...item, quantity: item.quantity + 1 } : item) : [...items, { variantId: selected, quantity: 1 }]);
      setAdded(true);
      setMessage('Added to your bag.');
    } catch { setMessage('Your browser blocked bag storage. Enable local storage to continue.'); }
  }
  if (!variants.some(item => item.available > 0)) return <p className="notice">This piece is sold out.</p>;
  return <div className="product-options">
    {colours.length > 1 ? <fieldset><legend>Colour</legend><div className="filters">
      {colours.map(item => <button type="button" key={item} aria-pressed={colour === item} onClick={() => { setColour(item); setSelected(''); setMessage(''); setAdded(false); }}>{item}</button>)}
    </div></fieldset> : <p className="mini">{colour}</p>}
    <fieldset><legend>Select size</legend><div className="filters">
      {variants.filter(item => item.colour === colour).map(item => <button type="button" key={item.id}
        disabled={!item.available} aria-label={item.size + (item.available ? '' : ' sold out')}
        aria-pressed={selected === item.id} onClick={() => { setSelected(item.id); setMessage(''); setAdded(false); }}>{item.size}</button>)}
    </div></fieldset>
    <button type="button" className="button red block" disabled={!selected} onClick={add}>Add to bag</button>
    {message && <p role="status">{message} {added && <Link className="underlined" href="/bag">View bag</Link>}</p>}
  </div>;
}
