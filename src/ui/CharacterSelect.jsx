import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../state/store.js';
import { characters } from '../content/characters.js';
import { input } from '../input/InputManager.js';
import { playChooseOut } from '../animation/timelines.js';

const STATS = [
  ['Rise', 'rise'],
  ['Descent', 'dive'],
  ['Agility', 'agility'],
];
const STAT_MAX = Object.fromEntries(STATS.map(([, k]) => [k, Math.max(...characters.map((c) => c.motion?.[k] ?? 0))]));

/** Flight speeds as bars, relative to the fastest character for each stat. */
function Stats({ c }) {
  if (!c.motion) return null;
  return (
    <span className="select-stats">
      {STATS.map(([label, k]) => (
        <span key={k} className="stat" title={`${c.motion[k]} m/s`}>
          <span className="stat-label">{label}</span>
          <span className="stat-bar" aria-label={`${label} ${c.motion[k]} metres per second`}>
            <i style={{ transform: `scaleX(${c.motion[k] / STAT_MAX[k]})` }} />
          </span>
        </span>
      ))}
    </span>
  );
}

/** The character's image, or a neutral silhouette when there is none (or the file is missing). */
function Portrait({ c }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [c.portrait]);
  if (!c.portrait || failed) {
    return (
      <span className="select-portrait select-portrait-empty" aria-hidden="true">
        <svg viewBox="0 0 64 80" width="56" height="70">
          <circle cx="32" cy="24" r="13" fill="currentColor" />
          <path d="M8 78c0-16 10.7-27 24-27s24 11 24 27z" fill="currentColor" />
        </svg>
      </span>
    );
  }
  return <img className="select-portrait" src={c.portrait} alt={c.name} onError={() => setFailed(true)} />;
}

/** Before the fall: pick who falls (shown live on the balcony) and how you see them. */
export function CharacterSelect() {
  const phase = useStore((s) => s.phase);
  const characterId = useStore((s) => s.settings.character);
  const view = useStore((s) => s.settings.view);
  const isTouch = useStore((s) => s.isTouch);
  const update = useStore((s) => s.updateSettings);
  const rootRef = useRef();
  const leaving = useRef(false);
  const visible = phase === 'choosing';

  const index = Math.max(0, characters.findIndex((c) => c.id === characterId));
  const current = characters[index];
  const step = (d) => update({ character: characters[(index + d + characters.length) % characters.length].id });

  const descend = () => {
    if (leaving.current) return;
    leaving.current = true;
    // This click is a user gesture, so pointer lock can be requested here.
    if (!useStore.getState().isTouch) input.requestPointerLock();
    gsap.to(rootRef.current, { opacity: 0, y: 20, duration: 0.6, ease: 'power2.in' });
    playChooseOut();
  };

  // Entrance animation: once, when the screen appears.
  useEffect(() => {
    if (!visible) {
      leaving.current = false;
      return;
    }
    const reduced = useStore.getState().settings.reducedMotion;
    gsap.fromTo(rootRef.current, { opacity: 0, y: reduced ? 0 : 24 }, { opacity: 1, y: 0, duration: reduced ? 0.3 : 1, delay: reduced ? 0 : 1.2, ease: 'power3.out' });
  }, [visible]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') step(-1);
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') step(1);
      if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') descend();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // re-binds with the latest index

  if (!visible) return null;

  return (
    <section ref={rootRef} className="select" aria-labelledby="select-title" style={{ '--accent': current.accent }}>
      <div className="select-head">
        <div className="eyebrow">Before the fall</div>
        <h2 id="select-title">Choose who falls</h2>
      </div>

      <div className="select-roster" role="radiogroup" aria-label="Character">
        {characters.map((c) => (
          <button
            key={c.id}
            role="radio"
            aria-checked={c.id === characterId}
            aria-label={`${c.name}, ${c.title}`}
            className={`roster-tile ${c.id === characterId ? 'is-on' : ''}`}
            style={{ '--accent': c.accent }}
            onClick={() => update({ character: c.id })}
          >
            <span className="roster-name">{c.name}</span>
          </button>
        ))}
      </div>

      <div className="select-row">
        <button className="select-arrow" onClick={() => step(-1)} aria-label="Previous character">
          <ChevronLeft size={18} strokeWidth={1.5} />
        </button>
        <div className="select-card is-on" key={current.id} aria-live="polite">
          <Portrait c={current} />
          <span className="select-text">
            <b>{current.name}</b>
            <small>{current.title}</small>
            <span className="select-blurb">{current.blurb}</span>
            <Stats c={current} />
          </span>
        </div>
        <button className="select-arrow" onClick={() => step(1)} aria-label="Next character">
          <ChevronRight size={18} strokeWidth={1.5} />
        </button>
      </div>

      <div className="select-foot">
        <div className="view-choice" role="radiogroup" aria-label="Camera view">
          {[
            ['first', 'First person'],
            ['third', 'Third person'],
          ].map(([id, label]) => (
            <button key={id} role="radio" aria-checked={view === id} className={view === id ? 'is-on' : ''} onClick={() => update({ view: id })}>
              {label}
            </button>
          ))}
        </div>
        <button className="enter descend" onClick={descend} autoFocus>
          <span>Descend as {current.name}</span>
        </button>
        {!isTouch && <span className="select-hint">← → to choose · Enter to descend · V switches view later</span>}
      </div>
    </section>
  );
}
