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
  const activeCount = (collection !== 'All' ? 1 : 0) + (colour !== 'All' ? 1 : 0);

  return <>
    {(collections.length > 2 || colours.length > 2) && (
      <div className="catalogue-filter-bar" role="region" aria-label="Filter collection">
        <div className="catalogue-filter-controls">
          {collections.length > 2 && (
            <label className="catalogue-filter-field">
              <span>Category</span>
              <select
                aria-label="Filter by category"
                value={collection}
                onChange={event => setCollection(event.target.value)}
              >
                {collections.map(item => <option key={item} value={item}>{item === 'All' ? 'All categories' : item}</option>)}
              </select>
            </label>
          )}
          {colours.length > 2 && (
            <label className="catalogue-filter-field">
              <span>Colour</span>
              <select
                aria-label="Filter by colour"
                value={colour}
                onChange={event => setColour(event.target.value)}
              >
                {colours.map(item => <option key={item} value={item}>{item === 'All' ? 'All colours' : item}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="catalogue-filter-meta">
          <span>{filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}</span>
          {activeCount > 0 && (
            <button
              type="button"
              className="text-button"
              onClick={() => { setCollection('All'); setColour('All'); }}
            >Reset ({activeCount})</button>
          )}
        </div>
      </div>
    )}

    {filtered.length > 0 ? (
      <div className="catalogue-grid">
        {filtered.map(product => <Link className="product-card" href={'/shop/' + product.slug} key={product.id}>
          <div className="product-art"><img src={product.image_url} alt={product.image_alt} width="550" height="550" loading="lazy" /></div>
          <div className="product-title"><h2>{product.name}</h2><span>{mode !== 'preview' ? <DisplayPrice kobo={product.price_kobo} /> : 'Preview'}</span></div>
          <p>{mode !== 'preview' && !product.variants.some(variant => variant.available > 0) ? 'Sold out' : product.collection}</p>
        </Link>)}
      </div>
    ) : (
      <div className="empty-state">
        <h2>No matching pieces.</h2>
        <p>Try another category or colour filter.</p>
        <button type="button" className="button light small" onClick={() => { setCollection('All'); setColour('All'); }}>Show all pieces</button>
      </div>
    )}
  </>;
}
