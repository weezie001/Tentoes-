'use client';

import { useEffect, useRef } from 'react';

const between = (value: number, from: number, to: number) => Math.max(0, Math.min(1, (value - from) / (to - from)));
function ease(amount: number) {
  return amount * amount * (3 - 2 * amount);
}

export function CampaignMotion() {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const section = track.current!;
    const viewport = stage.current!;
    const allowed = matchMedia('(min-width: 761px) and (min-height: 550px) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    function paint() {
      frame = 0;
      const distance = section.offsetHeight - viewport.offsetHeight;
      const progress = between(-section.getBoundingClientRect().top, 0, Math.max(1, distance));
      const match = ease(between(progress, .28, .38));
      const detail = ease(between(progress, .53, .62));
      const zoom = ease(between(progress, .17, .38));
      const pullback = ease(between(progress, .32, .52));
      const closeup = ease(between(progress, .75, .87));
      const variables = {
        '--tee': 1 - match, '--street': match * (1 - detail), '--olive': detail,
        '--tee-scale': .89 + zoom * 2.15 + ease(between(progress, 0, .16)) * .16,
        '--tee-angle': (-14 * (1 - between(progress, 0, .17))) + 'deg',
        '--street-scale': 2.55 - pullback * 1.55,
        '--closeup': closeup
      };
      for (const [key, value] of Object.entries(variables)) viewport.style.setProperty(key, String(value));
    }
    function scroll() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', scroll);
      section.classList.toggle('motion-ready', allowed.matches);
      if (!allowed.matches) return;
      paint();
      window.addEventListener('scroll', scroll, { passive: true });
      window.addEventListener('resize', scroll);
    }
    sync();
    allowed.addEventListener('change', sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', scroll);
      allowed.removeEventListener('change', sync);
    };
  }, []);
  return <section id="campaign" className="campaign-motion" ref={track} aria-label="Project Worldwide campaign">
    <div className="film-stage" ref={stage}>
      <article className="film-scene film-tee">
        <div className="film-art"><img src="/media/reel-piece-2.webp" alt="White Project Worldwide tee with the Tentoes wordmark and dove graphic" width="512" height="550" loading="lazy" /></div>
        <div className="film-copy"><p className="mini">The graphic tee</p><h2>Project<br/>Worldwide.</h2><p>A white tee, a dove and the Tentoes name in red.</p></div>
      </article>
      <article className="film-scene film-street">
        <div className="film-art"><img src="/media/campaign/street-tee.webp" alt="A model with arms extended, wearing a white tee with red Tentoes lettering on the back" width="1290" height="1720" loading="lazy" /></div>
        <div className="film-copy"><p className="mini">Project Worldwide</p><h2>Out in<br/>the world.</h2><p>The same flash of red, worn a different way.</p></div>
      </article>
      <article className="film-scene film-olive">
        <div className="film-art">
          <img className="film-olive-wide" src="/media/campaign/olive-full.webp" alt="A model in an olive set carrying a black and white Tentoes duffel" width="1290" height="1720" loading="lazy" />
          <img className="film-olive-close" src="/media/campaign/duffel.webp" alt="Close-up of embroidered sleeve and the Tentoes duffel" width="1290" height="1720" loading="lazy" />
        </div>
        <div className="film-copy"><p className="mini">A closer look</p><h2>In the<br/>details.</h2><div className="film-detail-copy"><p>The Tentoes footprint marks the side of the duffel.</p><p>Look closer at the stitched lettering on the sleeve.</p></div></div>
      </article>
    </div>
  </section>;
}
