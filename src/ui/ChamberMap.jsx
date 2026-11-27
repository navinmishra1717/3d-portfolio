import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { useStore, runtime } from '../state/store.js';
import { rooms } from '../rooms/roomDefs.js';
import { input } from '../input/InputManager.js';
import { playFastTravel, playReturn } from '../animation/timelines.js';

/** Accessible list of chambers with fast travel (also the keyboard / screen-reader path). */
export function ChamberMap() {
  const open = useStore((s) => s.mapOpen);
  const phase = useStore((s) => s.phase);
  const activeRoomId = useStore((s) => s.activeRoomId);
  const setMapOpen = useStore((s) => s.setMapOpen);
  const ref = useRef();

  useEffect(() => {
    if (!open) return undefined;
    input.exitPointerLock();
    const reduced = useStore.getState().settings.reducedMotion;
    gsap.fromTo(ref.current, { opacity: 0 }, { opacity: 1, duration: reduced ? 0.15 : 0.4 });
    gsap.fromTo(ref.current.querySelectorAll('li'), { opacity: 0, y: reduced ? 0 : 10 }, { opacity: 1, y: 0, stagger: 0.05, duration: 0.5, ease: 'power3.out' });
    ref.current.querySelector('button.chamber')?.focus();
    const onKey = (e) => e.key === 'Escape' && setMapOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setMapOpen]);

  if (!open) return null;
  const busy = phase === 'landing' || phase === 'returning' || phase === 'entering';

  const go = (room) => {
    setMapOpen(false);
    if (busy) return;
    if (phase === 'room' && activeRoomId === room.id) return;
    runtime.ignoreRoomId = null;
    playFastTravel(room);
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="map-title" ref={ref} onClick={(e) => e.target === e.currentTarget && setMapOpen(false)}>
      <div className="dialog map">
        <button className="dialog-close" onClick={() => setMapOpen(false)} aria-label="Close">
          <X size={16} strokeWidth={1.5} />
        </button>
        <div className="eyebrow">The chambers</div>
        <h2 id="map-title">Where would you land?</h2>
        <ol className="chambers">
          {rooms.map((r) => (
            <li key={r.id}>
              <button className={`chamber ${activeRoomId === r.id && phase === 'room' ? 'is-here' : ''}`} style={{ '--accent': r.accent }} onClick={() => go(r)} disabled={busy}>
                <span className="num">{r.numeral}</span>
                <span className="txt">
                  <b>{r.title}</b>
                  <small>{r.subtitle}</small>
                </span>
                <span className="kanji" aria-hidden="true">{r.kanji}</span>
              </button>
            </li>
          ))}
        </ol>
        {phase === 'room' && (
          <button
            className="btn"
            onClick={() => {
              setMapOpen(false);
              const r = rooms.find((x) => x.id === activeRoomId);
              if (r) playReturn(r);
            }}
          >
            Return to the fall
          </button>
        )}
      </div>
    </div>
  );
}
