import React, { useEffect, useRef, useState } from 'react';
import Experience from './components/Experience.jsx';

export default function App() {
  const [mode, setMode] = useState('intro');
  const [activeRoom, setActiveRoom] = useState(null);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = muted ? 0 : 0.35;
  }, [muted]);

  async function enterCastle() {
    try {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        await audioRef.current.play();
      }
    } catch (error) {
      console.info('Audio could not start. Check the audio file and browser permissions.', error);
    }
    setMode('falling');
  }

  return <main className="app-shell">
    <audio ref={audioRef} src="/audio/castle-theme.mp3" loop preload="auto" />
    <Experience mode={mode} setMode={setMode} activeRoom={activeRoom}
      setActiveRoom={setActiveRoom} audioRef={audioRef} />
    <header className="topbar">
      <a className="brand" href="#" onClick={e=>{e.preventDefault();setMode('intro');setActiveRoom(null);}}>INFINITY<span> / </span>PORTFOLIO</a>
      <div className="top-actions">
        <button className="sound-button" onClick={()=>setMuted(v=>!v)}>{muted ? 'SOUND OFF' : 'SOUND ON'}</button>
        <span className="chapter">A DEVELOPER’S WORLD</span>
      </div>
    </header>
    {mode === 'intro' && <section className="intro-screen">
      <div className="intro-kicker">AN INTERACTIVE PORTFOLIO EXPERIENCE</div>
      <h1>WELCOME TO<br/><em>THE INFINITY</em><br/>CASTLE</h1>
      <p>Fall into another dimension. Explore the rooms.<br/>Discover the mind behind the code.</p>
      <button className="enter-button" onClick={enterCastle}>ENTER THE CASTLE <span>↗</span></button>
      <div className="intro-foot">BEST EXPERIENCED WITH HEADPHONES · DESKTOP RECOMMENDED</div>
    </section>}
    {mode !== 'intro' && <div className="corner-mark">01 — 05 <span>THE DESCENT</span></div>}
    <div className="vignette" />
  </main>;
}