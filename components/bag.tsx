'use client';
import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import type { CartEntry } from '@/lib/types';

const key = 'tentoes-bag-v1';
const event = 'tentoes-bag-changed';
const empty = '[]';
function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(event, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(event, onChange);
  };
}
function snapshot() {
  try { return localStorage.getItem(key) ?? empty; } catch { return empty; }
}
function read(raw: string): CartEntry[] {
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const seen = new Set<string>();
    return data.filter(item => {
      if (typeof item?.variantId !== 'string' || !/^[\da-f-]{36}$/i.test(item.variantId) ||
          !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10 || seen.has(item.variantId)) return false;
      seen.add(item.variantId);
      return true;
    }).slice(0, 20);
  } catch { return []; }
}
export function useBag() {
  return read(useSyncExternalStore(subscribe, snapshot, () => empty));
}
export function bagSnapshot() {
  return read(snapshot());
}
export function saveBag(items: CartEntry[]) {
  localStorage.setItem(key, JSON.stringify(items));
  window.dispatchEvent(new Event(event));
}
export function BagLink() {
  const bag = useBag();
  return <Link className="bag-link" href="/bag">Bag <span>{bag.reduce((total, item) => total + item.quantity, 0)}</span></Link>;
}
