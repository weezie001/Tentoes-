'use client';
import { useRef, useState } from 'react';

type View = { id: number; name: string; colour: string; image: string };
export function Rack({ pieces, compact = false }: { pieces: View[]; compact?: boolean }) {
  const [selected, setSelected] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const piece = pieces[selected];
  function move(amount: number) {
    const index = (selected + amount + pieces.length) % pieces.length;
    setSelected(index);
    if (!dialog.current?.open) rail.current?.querySelectorAll('button')[index]?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  return <div className={'showroom' + (compact ? ' showroom-compact' : '')}>
    <div className="showroom-inner">
      <div className="rack-wall" ref={rail}>
        <div className="rail" aria-label="Project Worldwide garment views">
          {pieces.map((item, index) => <button type="button" className="hanger" key={item.id}
            aria-label={item.name} aria-pressed={selected === index}
            onFocus={() => setSelected(index)} onClick={() => setSelected(index)}
            onPointerEnter={event => { if (event.pointerType === 'mouse') setSelected(index); }}>
            <span className="hook" aria-hidden="true"></span>
            <span className="hanger-body"><img src={item.image} alt="" width="260" height="285" draggable={false} /></span>
          </button>)}
        </div>
      </div>
      <div className="rack-console">
        <div className="rack-selection" aria-live="polite"><span className="mini">On the rack</span><strong>{piece.name}</strong></div>
        <div className="rack-actions">
          <button type="button" className="step" onClick={() => move(-1)} aria-label="Previous garment view">−</button>
          <button type="button" className="step" onClick={() => move(1)} aria-label="Next garment view">+</button>
          <button type="button" className="button light small" onClick={() => dialog.current?.showModal()}>View garment</button>
        </div>
      </div>
    </div>
    <dialog ref={dialog} className="garment-dialog" aria-label={piece.name}>
      <div className="dialog-top"><span className="mini">Project Worldwide archive</span><form method="dialog"><button className="step" aria-label="Close">×</button></form></div>
      <div className="dialog-stage"><img src={piece.image} alt={piece.name} width="410" height="450" /></div>
      <div className="dialog-info"><div><h2>{piece.name}</h2><p>{piece.colour} · Campaign view</p></div><div className="rack-actions"><button type="button" className="step" onClick={() => move(-1)} aria-label="Previous garment view">−</button><button type="button" className="step" onClick={() => move(1)} aria-label="Next garment view">+</button></div></div>
    </dialog>
  </div>;
}
