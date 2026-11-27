import React, { useRef, useState } from 'react';
import { useStore } from '../state/store.js';
import { input } from '../input/InputManager.js';

const RADIUS = 52;

/** Mobile controls: left virtual joystick, right-side drag-to-look, action buttons. */
export function TouchControls() {
  const phase = useStore((s) => s.phase);
  const nearby = useStore((s) => s.nearbyRoomId);
  const atEdge = useStore((s) => s.atPlatformEdge);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const stick = useRef({ id: null, cx: 0, cy: 0 });
  const look = useRef({ id: null, x: 0, y: 0 });

  if (phase !== 'falling' && phase !== 'room') return null;

  const onStickStart = (e) => {
    const t = e.changedTouches[0];
    const r = e.currentTarget.getBoundingClientRect();
    stick.current = { id: t.identifier, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    onStickMove(e);
  };
  const onStickMove = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== stick.current.id) continue;
      let dx = t.clientX - stick.current.cx;
      let dy = t.clientY - stick.current.cy;
      const len = Math.hypot(dx, dy);
      if (len > RADIUS) {
        dx = (dx / len) * RADIUS;
        dy = (dy / len) * RADIUS;
      }
      input.touchMove.x = dx / RADIUS;
      input.touchMove.y = -dy / RADIUS;
      setKnob({ x: dx, y: dy, active: true });
    }
  };
  const onStickEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== stick.current.id) continue;
      stick.current.id = null;
      input.touchMove.x = 0;
      input.touchMove.y = 0;
      setKnob({ x: 0, y: 0, active: false });
    }
  };

  const onLookStart = (e) => {
    const t = e.changedTouches[0];
    look.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };
  const onLookMove = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== look.current.id) continue;
      input.addTouchLook((t.clientX - look.current.x) * 1.7, (t.clientY - look.current.y) * 1.7);
      look.current.x = t.clientX;
      look.current.y = t.clientY;
    }
  };
  const onLookEnd = (e) => {
    for (const t of e.changedTouches) if (t.identifier === look.current.id) look.current.id = null;
  };

  const hold = (key) => ({
    onTouchStart: (e) => {
      e.preventDefault();
      input[key] = true;
    },
    onTouchEnd: () => (input[key] = false),
    onTouchCancel: () => (input[key] = false),
  });

  return (
    <div className="touch">
      <div className="touch-look" onTouchStart={onLookStart} onTouchMove={onLookMove} onTouchEnd={onLookEnd} onTouchCancel={onLookEnd} />
      <div className="touch-stick" onTouchStart={onStickStart} onTouchMove={onStickMove} onTouchEnd={onStickEnd} onTouchCancel={onStickEnd} aria-hidden="true">
        <span className={`knob ${knob.active ? 'on' : ''}`} style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <div className="touch-buttons">
        {phase === 'falling' && (
          <>
            <button className="tbtn" {...hold('touchBrake')} aria-label="Slow fall">
              Slow
            </button>
            <button className="tbtn" {...hold('touchDive')} aria-label="Dive">
              Dive
            </button>
          </>
        )}
        {((phase === 'falling' && nearby) || (phase === 'room' && atEdge)) && (
          <button className="tbtn tbtn-main" onClick={() => input.emit('interact')}>
            {phase === 'falling' ? 'Land' : 'Leap'}
          </button>
        )}
        {phase === 'room' && (
          <button className="tbtn" onClick={() => input.emit('return')}>
            Return
          </button>
        )}
      </div>
    </div>
  );
}
