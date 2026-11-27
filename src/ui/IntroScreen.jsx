import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useStore } from '../state/store.js';
import { profile } from '../content/portfolio.js';
import { audio } from '../audio/AudioManager.js';
import { input } from '../input/InputManager.js';
import { playIntroFall } from '../animation/timelines.js';

export function IntroScreen() {
  const phase = useStore((s) => s.phase);
  const ready = useStore((s) => s.ready);
  const progress = useStore((s) => s.loadingProgress);
  const label = useStore((s) => s.loadingLabel);
  const isTouch = useStore((s) => s.isTouch);
  const rootRef = useRef();
  const leaving = useRef(false);

  useEffect(() => {
    if (!rootRef.current) return;
    const reduced = useStore.getState().settings.reducedMotion;
    const els = rootRef.current.querySelectorAll('[data-reveal]');
    gsap.fromTo(els, { opacity: 0, y: reduced ? 0 : 18 }, { opacity: 1, y: 0, duration: reduced ? 0.6 : 1.8, stagger: 0.18, ease: 'power3.out', delay: 0.3 });
    if (!reduced) {
      rootRef.current.querySelectorAll('[data-ls]').forEach((el) => {
        gsap.fromTo(el, { letterSpacing: '0.6em' }, { letterSpacing: el.dataset.ls, duration: 2.4, ease: 'power3.out', delay: 0.3 });
      });
    }
  }, []);

  if (phase !== 'loading' && phase !== 'intro' && !leaving.current) return null;

  const enter = () => {
    if (!ready || leaving.current) return;
    leaving.current = true;
    const store = useStore.getState();
    // Audio must start inside this click (browser autoplay policy).
    audio.volume = store.settings.volume;
    audio.muted = store.settings.muted;
    audio.ambience = store.settings.ambience;
    audio.start().then((src) => store.setAudioSource(src));
    if (!store.isTouch) input.requestPointerLock();
    gsap.to(rootRef.current, {
      opacity: 0,
      duration: store.settings.reducedMotion ? 0.4 : 1.4,
      ease: 'power2.inOut',
      onComplete: () => {
        leaving.current = false;
        if (rootRef.current) rootRef.current.style.display = 'none';
      },
    });
    playIntroFall();
  };

  return (
    <section ref={rootRef} className="intro" aria-labelledby="intro-title">
      <div className="intro-inner">
        <div className="intro-kanji" aria-hidden="true" data-reveal>
          果てなき城
        </div>
        <div className="intro-kicker" data-reveal data-ls="0.32em">
          {profile.name} · {profile.role}
        </div>
        <h1 id="intro-title" data-reveal data-ls="0.06em">
          The Endless <em>Castle</em>
        </h1>
        <p className="intro-copy" data-reveal>
          A portfolio you fall into. Drift through impossible halls,
          <br />
          land where the lanterns gather, and find what was built here.
        </p>
        <div className="intro-cta" data-reveal>
          {ready ? (
            <button className="enter" onClick={enter} autoFocus>
              <span>Enter the castle</span>
            </button>
          ) : (
            <div className="loading" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Loading the castle">
              <div className="loading-bar">
                <i style={{ transform: `scaleX(${progress})` }} />
              </div>
              <span>{label}</span>
            </div>
          )}
        </div>
        <div className="intro-foot" data-reveal>
          <span>{isTouch ? 'Left thumb to move · right thumb to look' : 'Mouse to look · WASD to move · Shift to dive · Space to slow'}</span>
          <span>Sound on · headphones recommended</span>
          <button className="linkish" onClick={() => useStore.getState().setFallbackMode(true)}>
            View the simple version
          </button>
        </div>
      </div>
    </section>
  );
}
