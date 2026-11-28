// The castle turns on every biwa strike: the whole structure rotates 90° about
// the shaft, room clusters swing, and the chambers trade places.
import gsap from 'gsap';
import { useStore, runtime } from '../state/store.js';
import { worldFrame } from '../world/worldFrame.js';
import { shuffleRooms } from '../rooms/roomDefs.js';
import { audio } from '../audio/AudioManager.js';
import { fadeTo } from './fader.js';

const TURN_DURATION = 3.4;
let deferred = false;

function reshuffle(lockedId) {
  shuffleRooms(lockedId);
  const store = useStore.getState();
  store.bumpLayout();
  store.setNearbyRoom(null);
}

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
  // A visitor inside a chamber keeps it; they turn with the castle (see controller).
  const lockedId = store.phase === 'room' ? store.activeRoomId : null;
  const finish = () => {
    worldFrame.angle = target;
    worldFrame.turning = false;
  };

  if (store.settings.reducedMotion) {
    if (store.phase === 'falling') {
      fadeTo(1, 0.35).then(() => {
        worldFrame.angle = target;
        reshuffle(lockedId);
        finish();
        fadeTo(0, 0.6);
      });
    } else {
      reshuffle(lockedId);
      finish();
    }
    return;
  }

  gsap.to(worldFrame, { angle: target, duration: TURN_DURATION, ease: 'power2.inOut', onComplete: finish });
  gsap.delayedCall(TURN_DURATION / 2, () => reshuffle(lockedId));
}

/** Wire the biwa clock to the castle. Returns an unsubscribe function. */
export function bindCastleTurnsToBiwa() {
  return audio.onBiwa(requestCastleTurn);
}
