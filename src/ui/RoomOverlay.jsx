import React, { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { X, CornerUpLeft, PanelRightOpen } from 'lucide-react';
import { useStore } from '../state/store.js';
import { roomById } from '../rooms/roomDefs.js';
import { playReturn } from '../animation/timelines.js';
import { CONTENT } from './RoomContent.jsx';

/** The chamber's portfolio content: real, editable React UI over the 3D room. */
export function RoomOverlay() {
  const phase = useStore((s) => s.phase);
  const activeRoomId = useStore((s) => s.activeRoomId);
  const panelOpen = useStore((s) => s.panelOpen);
  const focus = useStore((s) => s.focusedStation);
  const locked = useStore((s) => s.pointerLocked);
  const isTouch = useStore((s) => s.isTouch);
  const togglePanel = useStore((s) => s.togglePanel);
  const reduced = useStore((s) => s.settings.reducedMotion);
  const panelRef = useRef();
  const scrollRef = useRef();
  const room = roomById[activeRoomId];
  const visible = phase === 'room' && room;

  // Entrance animation
  useLayoutEffect(() => {
    if (!visible || !panelOpen || !panelRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(panelRef.current, { opacity: 0, x: reduced ? 0 : 40 }, { opacity: 1, x: 0, duration: reduced ? 0.3 : 0.9, ease: 'power3.out' });
      gsap.fromTo(
        panelRef.current.querySelectorAll('[data-anim]'),
        { opacity: 0, y: reduced ? 0 : 14 },
        { opacity: 1, y: 0, duration: reduced ? 0.3 : 0.7, stagger: reduced ? 0 : 0.05, delay: reduced ? 0 : 0.25, ease: 'power3.out' }
      );
    }, panelRef);
    return () => ctx.revert();
  }, [visible, panelOpen, activeRoomId, reduced]);

  // Scroll the focused station's entry into view
  useEffect(() => {
    if (!focus || !scrollRef.current) return;
    const el = scrollRef.current.querySelector(`[data-station="${CSS.escape(focus.id)}"]`);
    el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  }, [focus, reduced]);

  if (!visible) return null;
  const Content = CONTENT[room.id];

  return (
    <>
      {!panelOpen && (
        <button className="panel-reopen" onClick={togglePanel} aria-label="Show chamber panel (Tab)">
          <PanelRightOpen size={16} strokeWidth={1.5} />
          <span>{room.subtitle}</span>
        </button>
      )}
      {panelOpen && (
        <aside ref={panelRef} className="room-panel" style={{ '--accent': room.accent }} aria-labelledby="room-title">
          <div className="panel-head">
            <div className="eyebrow" data-anim>
              <span className="kanji" aria-hidden="true">{room.kanji}</span> {room.numeral} · {room.subtitle}
            </div>
            <h2 id="room-title" data-anim>
              {room.title}
            </h2>
            <button className="panel-close" onClick={togglePanel} aria-label="Hide panel (Tab)" title="Hide panel (Tab)">
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
          <div className="panel-scroll" ref={scrollRef}>
            <Content focus={focus} />
          </div>
          <div className="panel-foot">
            <button className="btn" onClick={() => playReturn(room)}>
              <CornerUpLeft size={14} strokeWidth={1.5} /> Return to the castle
            </button>
            {!isTouch && <span className="hint">{locked ? 'Esc to use the cursor' : 'Click the world to look again'}</span>}
          </div>
        </aside>
      )}
    </>
  );
}
