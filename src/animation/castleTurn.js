// The castle turns on every biwa strike: the whole structure rotates 90° about
// the shaft and room clusters swing. The chambers always keep their order
// (I About → V Contact, top to bottom); only the castle's orientation changes.
import gsap from 'gsap';
import { useStore, runtime } from '../state/store.js';
import { worldFrame } from '../world/worldFrame.js';
import { audio } from '../audio/AudioManager.js';
import { fadeTo } from './fader.js';

const TURN_DURATION = 3.4;
let deferred = false;


export function requestCastleTurn() {
  const store = useStore.getState();
  if (store.fallbackMode || store.phase === 'loading' || store.phase === 'intro' || store.phase === 'choosing') return;
  if (worldFrame.turning) return;
  // Never yank the world out from under a landing / return / fast-travel cinematic.
  if (runtime.cinematic) {
    if (!deferred) {
      deferred = true;
      const retry = () => {
        if (runtime.cinematic) gsap.delayedCall(0.25, retry);
        else {
          deferred = false;
          requestCastleTurn();
        }
      };
      gsap.delayedCall(0.25, retry);
    }
    return;
  }

  worldFrame.turning = true;
  store.announceTurn();
  store.triggerShift();
  audio.playSfx('shift');

  const target = worldFrame.angle + (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2);
  // A visitor inside a chamber turns with the castle (see controller).
  const finish = () => {
    worldFrame.angle = target;
    worldFrame.turning = false;
  };

  if (store.settings.reducedMotion) {
    if (store.phase === 'falling') {
      fadeTo(1, 0.35).then(() => {
        finish();
        fadeTo(0, 0.6);
      });
    } else {
      finish();
    }
    return;
  }

  gsap.to(worldFrame, { angle: target, duration: TURN_DURATION, ease: 'power2.inOut', onComplete: finish });
}

/** Wire the biwa clock to the castle. Returns an unsubscribe function. */
export function bindCastleTurnsToBiwa() {
  return audio.onBiwa(requestCastleTurn);
}
