import gsap from 'gsap';

// Full-screen black fader used by cinematic cuts and reduced-motion transitions.
let el = null;

export function registerFader(node) {
  el = node;
}

export function fadeTo(opacity, duration = 0.5) {
  return new Promise((resolve) => {
    if (!el) {
      resolve();
      return;
    }
    gsap.to(el, { opacity, duration, ease: 'sine.inOut', overwrite: true, onComplete: resolve });
  });
}
