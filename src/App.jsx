import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useStore } from './state/store.js';
import { audio } from './audio/AudioManager.js';
import { input } from './input/InputManager.js';
import { hasWebGL } from './utils/device.js';
import { registerFader } from './animation/fader.js';
import { ErrorBoundary } from './ui/ErrorBoundary.jsx';
import { FallbackPortfolio } from './ui/FallbackPortfolio.jsx';
import { IntroScreen } from './ui/IntroScreen.jsx';
import { HUD } from './ui/HUD.jsx';
import { RoomOverlay } from './ui/RoomOverlay.jsx';
import { ChamberMap } from './ui/ChamberMap.jsx';
import { SettingsPanel } from './ui/SettingsPanel.jsx';
import { TouchControls } from './ui/TouchControls.jsx';

// The 3D bundle is split out so the fallback page never downloads it.
const Experience = lazy(() => import('./scene/Experience.jsx'));

function useGlobalActions() {
  useEffect(() => {
    return input.on((action) => {
      const s = useStore.getState();
      if (action === 'map' && s.phase !== 'loading' && s.phase !== 'intro') s.setMapOpen(!s.mapOpen);
      if (action === 'mute') s.updateSettings({ muted: !s.settings.muted });
      if (action === 'panel' && s.phase === 'room') s.togglePanel();
      if (action === 'help') s.setHelpVisible(!s.helpVisible);
    });
  }, []);
}

function useAudioSettings() {
  const volume = useStore((s) => s.settings.volume);
  const muted = useStore((s) => s.settings.muted);
  const ambience = useStore((s) => s.settings.ambience);
  useEffect(() => audio.setVolume(volume), [volume]);
  useEffect(() => audio.setMuted(muted), [muted]);
  useEffect(() => audio.setAmbience(ambience), [ambience]);
  useEffect(() => {
    audio.preload();
    const onVis = () => (document.hidden ? audio.suspend() : audio.resume());
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
}

export default function App() {
  const fallbackMode = useStore((s) => s.fallbackMode);
  const contextLost = useStore((s) => s.contextLost);
  const isTouch = useStore((s) => s.isTouch);
  const [webgl] = useState(hasWebGL);
  const [crashed, setCrashed] = useState(false);
  useGlobalActions();
  useAudioSettings();
  useEffect(() => {
    if (fallbackMode) audio.setWind(0);
  }, [fallbackMode]);

  if (!webgl) return <FallbackPortfolio reason="webgl" />;
  if (crashed) return <FallbackPortfolio reason="error" />;
  if (contextLost) return <FallbackPortfolio reason="contextLost" />;

  return (
    <main className="app">
      {/* The canvas stays mounted under the simple version so returning is instant. */}
      <div className="stage" aria-hidden={fallbackMode} style={fallbackMode ? { visibility: 'hidden' } : undefined}>
        <ErrorBoundary onError={() => setCrashed(true)}>
          <Suspense fallback={null}>
            <Experience />
          </Suspense>
        </ErrorBoundary>
        <div className="grade" aria-hidden="true" />
        <div ref={registerFader} className="fader" aria-hidden="true" />
        <IntroScreen />
        <HUD />
        <RoomOverlay />
        <ChamberMap />
        <SettingsPanel />
        {isTouch && <TouchControls />}
      </div>
      {fallbackMode && (
        <div className="fallback-layer">
          <FallbackPortfolio reason="choice" canReturn />
        </div>
      )}
    </main>
  );
}
