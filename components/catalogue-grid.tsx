'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { StoreMode, Product } from '@/lib/types';
import { DisplayPrice } from './store-currency';

export function CatalogueGrid({ products, mode }: { products: Product[]; mode: StoreMode }) {
  const [collection, setCollection] = useState('All');
  const [colour, setColour] = useState('All');
  const collections = ['All', ...Array.from(new Set(products.map(product => product.collection)))];
  const colours = ['All', ...Array.from(new Set(products.flatMap(product => product.variants.map(variant => variant.colour))))];
  const filtered = products.filter(product =>
    (collection === 'All' || product.collection === collection) &&
    (colour === 'All' || product.variants.some(variant => variant.colour === colour))
  );
  return <>
    {collections.length > 2 && <div className="filters" aria-label="Filter by category">{collections.map(item =>
      <button type="button" aria-pressed={item === collection} onClick={() => setCollection(item)} key={item}>{item}</button>
    )}</div>}
    {colours.length > 2 && <div className="filters" aria-label="Filter by colour">{colours.map(item =>
      <button type="button" aria-pressed={item === colour} onClick={() => setColour(item)} key={item}>{item}</button>
    )}</div>}
    <div className="catalogue-grid">
      {filtered.map(product => <Link className="product-card" href={'/shop/' + product.slug} key={product.id}>
        <div className="product-art"><img src={product.image_url} alt={product.image_alt} width="550" height="550" loading="lazy" /></div>
        <div className="product-title"><h2>{product.name}</h2><span>{mode !== 'preview' ? <DisplayPrice kobo={product.price_kobo} /> : 'Preview'}</span></div>
        <p>{mode !== 'preview' && !product.variants.some(variant => variant.available > 0) ? 'Sold out' : product.collection}</p>
      </Link>)}
    </div>
  </>;
}
