// Web Audio manager: seamless music loop, wind tied to fall speed, and
// synthesised sound effects. Music starts only after an explicit user gesture
// and is independent of React, so it keeps playing across every transition.
import { renderScore } from './proceduralScore.js';

const TRACK_URL = `${import.meta.env.BASE_URL}audio/castle-theme.mp3`;
const CROSSFADE_S = 0.04;

class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.musicSource = null;
    this.buffer = null;
    this.source = null; // 'track' | 'procedural'
    this.volume = 0.7;
    this.muted = false;
    this.ambience = true;
    this.started = false;
    this.preloadPromise = null;
    this.rawTrack = null;
  }

  /** Fetch the soundtrack bytes early (no AudioContext needed yet). */
  preload() {
    if (!this.preloadPromise) {
      this.preloadPromise = fetch(TRACK_URL)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const type = r.headers.get('content-type') || '';
          if (type.includes('text/html')) throw new Error('soundtrack missing');
          return r.arrayBuffer();
        })
        .then((bytes) => (this.rawTrack = bytes))
        .catch((err) => {
          console.info('[audio] soundtrack unavailable, the procedural score will play instead:', err.message);
          this.rawTrack = null;
        });
    }
    return this.preloadPromise;
  }

  /** Must be called from a user gesture (the ENTER click). */
  async start() {
    if (this.started) return this.source;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    // Resume synchronously inside the gesture where possible.
    this.ctx.resume?.();
    this.started = true;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.9;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.8;
    this.sfxGain.connect(this.master);

    this.setupWind();

    // `?score=procedural` forces the built-in original score (handy for testing).
    const forceProcedural = new URLSearchParams(window.location.search).get('score') === 'procedural';
    if (!forceProcedural) await this.preload();
    let buffer = null;
    if (this.rawTrack && !forceProcedural) {
      try {
        const decoded = await this.ctx.decodeAudioData(this.rawTrack.slice(0));
        buffer = this.makeSeamless(decoded);
        this.source = 'track';
      } catch (err) {
        console.info('[audio] could not decode soundtrack, using procedural score:', err?.message);
      }
    }
    if (!buffer) {
      const score = renderScore();
      buffer = this.ctx.createBuffer(2, score.left.length, score.sampleRate);
      buffer.copyToChannel(score.left, 0);
      buffer.copyToChannel(score.right, 1);
      this.source = 'procedural';
    }
    this.buffer = buffer;
    this.playLoop();
    this.applyVolume(1.6);
    return this.source;
  }

  /**
   * Trim encoder silence and bake an equal-power crossfade of the tail into
   * the head, so looping the buffer is click-free and gapless.
   */
  makeSeamless(buf) {
    const ch = buf.numberOfChannels;
    const n = buf.length;
    const sr = buf.sampleRate;
    const threshold = 0.0008;
    const isSilent = (i) => {
      for (let c = 0; c < ch; c++) if (Math.abs(buf.getChannelData(c)[i]) > threshold) return false;
      return true;
    };
    let start = 0;
    const maxTrim = Math.floor(sr * 0.12);
    while (start < maxTrim && isSilent(start)) start++;
    let end = n - 1;
    while (n - 1 - end < maxTrim && end > start && isSilent(end)) end--;
    const len = end - start + 1;
    const F = Math.min(Math.floor(CROSSFADE_S * sr), Math.floor(len / 4));
    const outLen = len - F;
    const out = this.ctx.createBuffer(ch, outLen, sr);
    for (let c = 0; c < ch; c++) {
      const src = buf.getChannelData(c);
      const dst = out.getChannelData(c);
      for (let i = 0; i < outLen; i++) dst[i] = src[start + i];
      for (let i = 0; i < F; i++) {
        const t = i / F;
        const fadeIn = Math.sin((t * Math.PI) / 2);
        const fadeOut = Math.cos((t * Math.PI) / 2);
        dst[i] = src[start + i] * fadeIn + src[start + outLen + i] * fadeOut;
      }
    }
    return out;
  }

  playLoop() {
    if (!this.ctx || !this.buffer) return;
    this.musicSource?.stop();
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.loop = true;
    src.connect(this.musicGain);
    src.start(this.ctx.currentTime + 0.05);
    this.musicSource = src;
  }

  setupWind() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; // brown-ish
      d[i] = b * 6;
    }
    // Crossfade ends so the 2 s noise loop has no seam.
    const F = 2048;
    for (let i = 0; i < F; i++) d[i] = d[i] * (i / F) + d[len - F + i] * (1 - i / F);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.loopEnd = (len - F) / ctx.sampleRate;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 400;
    this.windFilter.Q.value = 0.7;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    src.connect(this.windFilter).connect(this.windGain).connect(this.master);
    src.start();
  }

  /** speed in m/s of descent. */
  setWind(speed) {
    if (!this.ctx || !this.windGain) return;
    const k = this.ambience ? Math.min(1, Math.max(0, (speed - 1) / 20)) : 0;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(k * 0.22, t, 0.25);
    this.windFilter.frequency.setTargetAtTime(250 + k * 900, t, 0.3);
  }

  applyVolume(ramp = 0.25) {
    if (!this.ctx || !this.master) return;
    const v = this.muted ? 0 : this.volume;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, ramp / 3);
  }

  setVolume(v) {
    this.volume = v;
    this.applyVolume();
  }

  setMuted(m) {
    this.muted = m;
    this.applyVolume();
  }

  setAmbience(on) {
    this.ambience = on;
    if (!on) this.setWind(0);
  }

  suspend() {
    this.ctx?.suspend?.();
  }

  resume() {
    this.ctx?.resume?.();
  }

  // ─── Synthesised effects ──────────────────────────────────────────────────
  playSfx(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!this.ambience && name !== 'chime') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this.sfxGain;
    const env = (g, a, peak, decay) => {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
    };
    if (name === 'shift') {
      // Deep boom + groaning timber
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(32, t + 2.5);
      env(g, 0.04, 0.55, 2.8);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 3);
      const c = ctx.createOscillator();
      const cf = ctx.createBiquadFilter();
      const cg = ctx.createGain();
      c.type = 'sawtooth';
      c.frequency.setValueAtTime(48, t);
      for (let i = 1; i < 14; i++) c.frequency.setValueAtTime(42 + Math.random() * 26, t + i * 0.17);
      cf.type = 'bandpass';
      cf.frequency.value = 420;
      cf.Q.value = 6;
      cg.gain.setValueAtTime(0.0001, t);
      cg.gain.exponentialRampToValueAtTime(0.08, t + 0.4);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
      c.connect(cf).connect(cg).connect(out);
      c.start(t);
      c.stop(t + 3);
    } else if (name === 'land') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(110, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
      env(g, 0.01, 0.4, 0.4);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.6);
    } else if (name === 'whoosh') {
      const len = ctx.sampleRate * 1.4;
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource();
      s.buffer = b;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(300, t);
      f.frequency.exponentialRampToValueAtTime(1800, t + 0.7);
      f.frequency.exponentialRampToValueAtTime(400, t + 1.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      s.connect(f).connect(g).connect(out);
      s.start(t);
    } else if (name === 'chime') {
      for (const [f, d] of [[880, 0], [1318.5, 0.06]]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + d);
        g.gain.exponentialRampToValueAtTime(0.06, t + d + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.2);
        o.connect(g).connect(out);
        o.start(t + d);
        o.stop(t + d + 1.3);
      }
    } else if (name === 'slide') {
      const len = ctx.sampleRate * 1.6;
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 700));
      const s = ctx.createBufferSource();
      s.buffer = b;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      s.connect(f).connect(g).connect(out);
      s.start(t);
    }
  }
}

export const audio = new AudioManager();
