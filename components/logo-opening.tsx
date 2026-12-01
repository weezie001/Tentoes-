'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';

const title = 'Wear Confidence.';
const message = 'Build Community. Create Without Limits.';
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const progressBetween = (value: number, start: number, end: number) => clamp((value - start) / (end - start));

export function LogoOpening({ active }: { active: boolean }) {
  const intro = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const region = intro.current;
    const viewport = stage.current;
    const logo = logoRef.current;
    if (!region || !viewport || !logo) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce), (max-height: 439px)');
    const headline = viewport.querySelector<HTMLElement>('[data-type=title]');
    const tagline = viewport.querySelector<HTMLElement>('[data-type=message]');
    if (!headline || !tagline) return;

    let pending = 0;
    let lastProgress = -1;
    function paint() {
      pending = 0;
      if (!region || !viewport || !logo || !headline || !tagline) return;
      const length = Math.max(1, region.offsetHeight - viewport.offsetHeight);
      const progress = clamp(-region.getBoundingClientRect().top / length);
      if (progress === lastProgress) return;
      lastProgress = progress;
      viewport.style.setProperty('--hero-parallax', String(progress * 9) + '%');
      viewport.style.setProperty('--hero-zoom', String(1 + progress * .08));
      const reveal = progressBetween(progress, 0, .46);
      const travel = 1 - (1 - reveal) ** 3;
      logo.style.setProperty('--logo-offset', String(38 * (1 - travel)) + 'vw');
      logo.style.setProperty('--logo-opacity', String(reveal * reveal * (3 - 2 * reveal)));
      const count = Math.floor(progressBetween(progress, .18, .57) * title.length);
      const tail = Math.floor(progressBetween(progress, .52, .91) * message.length);
      headline.textContent = title.slice(0, count);
      tagline.textContent = message.slice(0, tail);
      viewport.dataset.typing = progress < .18 ? 'waiting' : progress < .57 ? 'title' : progress < .93 ? 'message' : 'done';
    }

    function schedule() {
      if (!pending) pending = requestAnimationFrame(paint);
    }
    function configure() {
      cancelAnimationFrame(pending);
      pending = 0;
      lastProgress = -1;
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (!region || !viewport || !logo || !headline || !tagline) return;
      region.classList.toggle('logo-opening-motion', !reduced.matches);
      if (reduced.matches) {
        viewport.style.removeProperty('--hero-parallax');
        viewport.style.removeProperty('--hero-zoom');
        logo.style.removeProperty('--logo-offset');
        logo.style.removeProperty('--logo-opacity');
        headline.textContent = title;
        tagline.textContent = message;
        viewport.removeAttribute('data-typing');
      } else {
        paint();
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
      }
    }
    configure();
    reduced.addEventListener('change', configure);
    return () => {
      reduced.removeEventListener('change', configure);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(pending);
    };
  }, []);

  return <section className="logo-opening" aria-labelledby="opening-title" ref={intro}>
    <div className="opening-stage" ref={stage}>
      <div className="opening-background" aria-hidden="true">
        <img src="/media/campaign/opening-portrait.jpg" alt="" width="1440" height="1800" fetchPriority="high" draggable={false} />
      </div>
      <div className="opening-top"><p className="mini">Ten Toes Network Worldwide</p><a href="#rack" className="underlined">Explore the rack</a></div>
      <div className="opening-model" ref={logoRef} aria-hidden="true">
        <img className="opening-mark opening-mark-left" src="/media/opening-logo.png" alt="" width="332" height="479" draggable={false} />
        <img className="opening-mark opening-mark-right" src="/media/opening-logo.png" alt="" width="332" height="479" draggable={false} />
        <p className="opening-cue mini">Scroll to reveal</p>
      </div>
      <div className="opening-copy">
        <h1 id="opening-title"><span className="opening-readable">{title}</span><span className="opening-line opening-line-title" aria-hidden="true"><span className="opening-space">{title}</span><span className="opening-output"><span data-type="title">{title}</span><i /></span></span></h1>
        <p><span className="opening-readable">{message}</span><span className="opening-line opening-line-message" aria-hidden="true"><span className="opening-space">{message}</span><span className="opening-output"><span data-type="message">{message}</span><i /></span></span></p>
        <Link href="/shop" className="button light">{active ? 'Shop the collection' : 'Preview the collection'}</Link>
      </div>
    </div>
  </section>;
}
