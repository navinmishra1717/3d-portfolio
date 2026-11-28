import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../state/store.js';
import { input } from '../input/InputManager.js';
import { characters } from '../content/characters.js';

function Row({ label, children, hint }) {
  return (
    <label className="setting">
      <span className="setting-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      {children}
    </label>
  );
}

export function SettingsPanel() {
  const open = useStore((s) => s.settingsOpen);
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const setOpen = useStore((s) => s.setSettingsOpen);
  const audioSource = useStore((s) => s.audioSource);

  useEffect(() => {
    if (!open) return undefined;
    input.exitPointerLock();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  if (!open) return null;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="dialog settings">
        <button className="dialog-close" onClick={() => setOpen(false)} aria-label="Close settings">
          <X size={16} strokeWidth={1.5} />
        </button>
        <div className="eyebrow">Settings</div>
        <h2 id="settings-title">Tune the castle</h2>

        <Row label="View" hint="Third person shows your wanderer; press V to switch">
          <select value={settings.view} onChange={(e) => update({ view: e.target.value })}>
            <option value="first">First person</option>
            <option value="third">Third person</option>
          </select>
        </Row>
        <Row label="Character" hint="Visible in third person">
          <select value={settings.character} onChange={(e) => update({ character: e.target.value })}>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.title}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Look sensitivity" hint={`${settings.sensitivity.toFixed(2)}×`}>
          <input type="range" min={0.3} max={2.5} step={0.05} value={settings.sensitivity} onChange={(e) => update({ sensitivity: Number(e.target.value) })} />
        </Row>
        <Row label="Invert vertical look">
          <input type="checkbox" checked={settings.invertY} onChange={(e) => update({ invertY: e.target.checked })} />
        </Row>
        <Row label="Reduced motion" hint="No roll, sway or swoops; fades instead of flights">
          <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => update({ reducedMotion: e.target.checked })} />
        </Row>
        <Row label="Graphics quality" hint="Low: fewer lights, no shadows, lighter effects">
          <select value={settings.quality} onChange={(e) => update({ quality: e.target.value })}>
            <option value="high">High</option>
            <option value="low">Low</option>
          </select>
        </Row>
        <Row label="Volume" hint={settings.muted ? 'muted' : `${Math.round(settings.volume * 100)}%`}>
          <input type="range" min={0} max={1} step={0.01} value={settings.volume} onChange={(e) => update({ volume: Number(e.target.value), muted: false })} />
        </Row>
        <Row label="Mute">
          <input type="checkbox" checked={settings.muted} onChange={(e) => update({ muted: e.target.checked })} />
        </Row>
        <Row label="Wind & castle sounds">
          <input type="checkbox" checked={settings.ambience} onChange={(e) => update({ ambience: e.target.checked })} />
        </Row>
        <p className="settings-note">
          Music: {audioSource === 'track' ? 'castle-theme (looping)' : audioSource === 'procedural' ? 'original procedural score (soundtrack file not found)' : 'starts when you enter'}.
          Settings are saved in this browser.
        </p>
        <button className="linkish" onClick={() => useStore.setState({ settingsOpen: false, fallbackMode: true })}>
          Switch to the simple version
        </button>
      </div>
    </div>
  );
}
