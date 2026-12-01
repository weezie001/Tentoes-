'use client';

import { useEffect, useRef, useState } from 'react';

const choices = [
  { id: 'barlow', name: 'Barlow Condensed' },
  { id: 'grotesk', name: 'Space Grotesk' },
  { id: 'serif', name: 'Instrument Serif' }
] as const;
type TypeStyle = (typeof choices)[number]['id'];
const storageKey = 'tentoes:heading-font';

export function TypePreview() {
  const menu = useRef<HTMLDetailsElement>(null);
  const [style, setStyle] = useState<TypeStyle>('barlow');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      const choice = choices.find(item => item.id === saved);
      if (choice) setStyle(choice.id);
    } catch {
      // The preview still works when the browser blocks storage.
    }
  }, []);

  useEffect(() => {
    const storefront = menu.current?.closest<HTMLElement>('.storefront');
    if (storefront) storefront.dataset.typeStyle = style;
  }, [style]);

  function select(id: TypeStyle) {
    setStyle(id);
    try {
      localStorage.setItem(storageKey, id);
    } catch {
      // The choice stays active for this visit.
    }
  }

  return <details className="type-preview" ref={menu}>
    <summary>Compare fonts</summary>
    <div className="type-choices" role="group" aria-label="Storefront heading font">
      {choices.map(choice => <button key={choice.id} type="button" data-sample={choice.id} aria-pressed={style === choice.id} onClick={() => select(choice.id)}>
        <span>{choice.name}</span>
        <strong aria-hidden="true">Project Worldwide</strong>
      </button>)}
    </div>
  </details>;
}
