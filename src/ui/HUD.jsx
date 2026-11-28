import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Settings2, Map as MapIcon } from 'lucide-react';
import { useStore, runtime } from '../state/store.js';
import { rooms, roomById, PLATFORM } from '../rooms/roomDefs.js';
import { WORLD } from '../config/constants.js';
import { periodicDelta } from '../utils/device.js';
import { playReturn, playLanding } from '../animation/timelines.js';

/** Polls the mutable runtime at ~10 Hz for HUD readouts. */
function useRuntimeSample() {
  const [sample, setSample] = useState({ depth: 0, stratum: 1, next: null, bearing: 0, dist: 0, speed: 0 });
  useEffect(() => {
    const id = setInterval(() => {
      const y = runtime.pos.y;
      const depthInPeriod = ((-y % WORLD.PERIOD) + WORLD.PERIOD) % WORLD.PERIOD;
      // Next chamber below (smallest positive drop).
      let next = null;
      let best = Infinity;
      for (const r of rooms) {
        if (r.id === runtime.ignoreRoomId) continue;
        const dy = periodicDelta(y, r.floorY, WORLD.PERIOD);
        const drop = dy > -2 ? dy : dy + WORLD.PERIOD;
        if (drop < best) {
          best = drop;
          next = r;
        }
      }
      let bearing = 0;
      if (next) {
        const tip = next.toWorld(0, 0, PLATFORM.length * 0.7);
        const ang = Math.atan2(-(tip.x - runtime.pos.x), -(tip.z - runtime.pos.z));
        bearing = Math.atan2(Math.sin(ang - runtime.yaw), Math.cos(ang - runtime.yaw));
      }
      setSample({ depth: depthInPeriod, stratum: Math.floor(depthInPeriod / WORLD.CHUNK_HEIGHT) + 1, next, bearing, dist: Math.max(0, best), speed: runtime.fallSpeed });
    }, 100);
    return () => clearInterval(id);
  }, []);
  return sample;
}

function Compass({ sample }) {
  if (!sample.next) return null;
  const deg = (-sample.bearing * 180) / Math.PI;
  return (
    <div className="compass" aria-hidden="true">
      <div className="compass-ring" style={{ '--accent': sample.next.accent }}>
        <span className="compass-arrow" style={{ transform: `rotate(${deg}deg)` }} />
      </div>
      <div className="compass-text">
        <b style={{ color: sample.next.accent }}>
          {sample.next.numeral} · {sample.next.subtitle}
        </b>
        <span>{Math.round(sample.dist)} m below</span>
      </div>
    </div>
  );
}

function Prompt() {
  const phase = useStore((s) => s.phase);
  const nearbyRoomId = useStore((s) => s.nearbyRoomId);
  const station = useStore((s) => s.focusedStation);
  const atEdge = useStore((s) => s.atPlatformEdge);
  const isTouch = useStore((s) => s.isTouch);
  const activeRoomId = useStore((s) => s.activeRoomId);
  const key = isTouch ? 'Tap' : 'E';

  let content = null;
  if (phase === 'falling' && nearbyRoomId) {
    const r = roomById[nearbyRoomId];
    content = (
      <button className="prompt prompt-action" style={{ '--accent': r.accent }} onClick={() => playLanding(r)}>
        <kbd>{key}</kbd>
        <span>
          Land at <b>{r.numeral} · {r.subtitle}</b>
        </span>
        <small>or steer onto the lantern pier · Shift to dive past</small>
      </button>
    );
  } else if (phase === 'room' && atEdge) {
    const r = roomById[activeRoomId];
    content = (
      <button className="prompt prompt-action" onClick={() => r && playReturn(r)}>
        <kbd>{key}</kbd>
        <span>Leap back into the castle</span>
      </button>
    );
  } else if (phase === 'room' && station) {
    content = (
      <div className="prompt" role="status">
        <span>{station.label}</span>
        <small>details in the panel</small>
      </div>
    );
  }
  return <div className="prompt-slot" aria-live="polite">{content}</div>;
}

function ControlsHelp() {
  const phase = useStore((s) => s.phase);
  const visible = useStore((s) => s.helpVisible);
  const locked = useStore((s) => s.pointerLocked);
  const isTouch = useStore((s) => s.isTouch);
  if (!visible || isTouch) return null;
  const rows =
    phase === 'room'
      ? [['WASD', 'walk'], ['Shift', 'run'], ['Tab', 'panel'], ['Q / Esc', 'return to the castle'], ['C', 'chambers'], ['V', 'switch view'], ['H', 'hide help']]
      : [['WASD', 'steer'], ['Shift', 'dive'], ['Space', 'rise'], ['E', 'land'], ['C', 'chambers'], ['V', 'switch view'], ['H', 'hide help']];
  return (
    <div className="help" aria-label="Controls">
      {!locked && <div className="help-lock">Click the world to look around</div>}
      {rows.map(([k, v]) => (
        <div key={k}>
          <kbd>{k}</kbd>
          <span>{v}</span>
        </div>
      ))}
    </div>
  );
}

/** A brief caption when the biwa sounds and the castle turns. */
function TurnBanner() {
  const turnId = useStore((s) => s.turnId);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!turnId) return undefined;
    setShown(true);
    const t = setTimeout(() => setShown(false), 3600);
    return () => clearTimeout(t);
  }, [turnId]);
  if (!shown) return null;
  return (
    <div className="turn-banner" role="status" key={turnId}>
      <span>The castle turns</span>
    </div>
  );
}

export function HUD() {
  const phase = useStore((s) => s.phase);
  const muted = useStore((s) => s.settings.muted);
  const volume = useStore((s) => s.settings.volume);
  const updateSettings = useStore((s) => s.updateSettings);
  const setMapOpen = useStore((s) => s.setMapOpen);
  const setSettingsOpen = useStore((s) => s.setSettingsOpen);
  const activeRoomId = useStore((s) => s.activeRoomId);
  const audioSource = useStore((s) => s.audioSource);
  const view = useStore((s) => s.settings.view);
  const sample = useRuntimeSample();
  const inWorld = phase !== 'loading' && phase !== 'intro' && phase !== 'choosing';
  const room = roomById[activeRoomId];

  return (
    <>
      <header className="hud-top">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="14" height="14">
              <rect x="4" y="3" width="8" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
              <path d="M4 6.5h8M4 9.5h8M6 1.5h4M6 14.5h4" stroke="currentColor" strokeWidth="1.1" />
            </svg>
          </span>
          <span>The Infinity Castle</span>
        </div>
        <div className="hud-actions">
          {inWorld && (
            <button className="icon-btn" onClick={() => setMapOpen(true)} aria-label="Open chamber map (C)" title="Chambers (C)">
              <MapIcon size={15} strokeWidth={1.5} />
            </button>
          )}
          <div className="sound">
            <button className="icon-btn" onClick={() => updateSettings({ muted: !muted })} aria-label={muted ? 'Unmute sound (M)' : 'Mute sound (M)'} title={muted ? 'Sound off (M)' : 'Sound on (M)'}>
              {muted ? <VolumeX size={15} strokeWidth={1.5} /> : <Volume2 size={15} strokeWidth={1.5} />}
            </button>
            <input
              className="volume"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              aria-label="Volume"
              onChange={(e) => updateSettings({ volume: Number(e.target.value), muted: false })}
            />
          </div>
          <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings" title="Settings">
            <Settings2 size={15} strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {inWorld && (
        <>
          <div className="location" aria-live="polite">
            {room && (phase === 'room' || phase === 'landing') ? (
              <>
                <span className="loc-num" style={{ color: room.accent }}>{room.numeral}</span>
                <span className="loc-main">{room.title}</span>
                <span className="loc-sub">{room.subtitle}</span>
              </>
            ) : (
              <>
                <span className="loc-num" aria-hidden="true">{sample.speed < -0.5 ? '↑' : '↓'}</span>
                <span className="loc-main">Stratum {sample.stratum}</span>
                <span className="loc-sub">
                  {Math.round(sample.depth)} m ·{' '}
                  {sample.speed > 0.5 ? `falling ${sample.speed.toFixed(1)} m/s` : sample.speed < -0.5 ? `rising ${(-sample.speed).toFixed(1)} m/s` : 'hovering'}
                  {audioSource === 'procedural' ? ' · procedural score' : ''}
                </span>
              </>
            )}
          </div>
          {phase === 'falling' && <Compass sample={sample} />}
          <Prompt />
          <ControlsHelp />
          <TurnBanner />
          {(phase === 'falling' || phase === 'room') && view !== 'third' && <div className="reticle" aria-hidden="true" />}
        </>
      )}
    </>
  );
}
