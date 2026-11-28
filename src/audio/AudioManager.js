// Web Audio manager: seamless music loop, wind tied to fall speed, and
// synthesised sound effects. Music starts only after an explicit user gesture
// and is independent of React, so it keeps playing across every transition.
import { renderScore } from './proceduralScore.js';
import { renderBiwaPhrase } from './biwa.js';

const BIWA_PERIOD_FALLBACK_S = 30;
const MUSIC_LEVEL = 0.9;
const MUSIC_DUCKED = 0.42; // background dims while the biwa speaks
const BIWA_LEVEL = 1.45; // the biwa sits clearly above the music

const TRACK_URL = `${import.meta.env.BASE_URL}audio/castle-theme.mp3`;
const DEFAULT_TRACK = '__castle__';
const BIWA_URL = `${import.meta.env.BASE_URL}audio/biwa_audio.mp3`;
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
    // Biwa: a phrase struck at every loop boundary (every ~30 s), on the audio clock.
    this.biwaBuffer = null;
    this.biwaListeners = new Set();
    this.loopStartTime = 0;
    this.nextBiwaTime = null;
    this.biwaTimer = null;
    // Music tracks (castle theme + per-character themes), decoded once and cached.
    this.trackCache = new Map();
    this.currentTrack = null;
    this.defaultBuffer = null;
    this.pendingTrack = null;
    this.loadingTrack = null;
    this.musicSourceGain = null;
  }

  /** Subscribe to biwa strikes (fires when the strike is heard). Returns unsubscribe. */
  onBiwa(fn) {
    this.biwaListeners.add(fn);
    return () => this.biwaListeners.delete(fn);
  }

  emitBiwa() {
    this.biwaListeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('[audio] biwa listener failed', err);
      }
    });
  }

  /**
   * Look-ahead scheduler: the phrase is started sample-accurately on the
   * AudioContext clock every 30 s; listeners fire as it sounds.
   */
  startBiwaClock() {
    clearInterval(this.biwaTimer);
    if (!this.ctx) {
      // No Web Audio at all: keep the castle turning on a plain timer.
      this.biwaTimer = setInterval(() => this.emitBiwa(), BIWA_PERIOD_FALLBACK_S * 1000);
      return;
    }
    // A fixed 30 s clock, independent of whichever music track is looping.
    const period = BIWA_PERIOD_FALLBACK_S;
    this.nextBiwaTime = this.loopStartTime + period;
    this.biwaTimer = setInterval(() => {
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      while (this.nextBiwaTime < now - 0.05) this.nextBiwaTime += period; // missed (e.g. tab hidden)
      const at = this.nextBiwaTime;
      if (at - now < 0.6) {
        if (this.biwaBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.biwaBuffer;
          src.connect(this.biwaGain);
          src.start(at);
          this.duckMusic(at, this.biwaBuffer.duration);
        }
        setTimeout(() => this.emitBiwa(), Math.max(0, (at - now) * 1000));
        this.nextBiwaTime += period;
      }
    }, 150);
  }

  /** Dim the soundtrack under the biwa phrase, then let it swell back. */
  duckMusic(at, duration) {
    const g = this.musicGain.gain;
    g.cancelScheduledValues(at - 0.3);
    g.setValueAtTime(MUSIC_LEVEL, at - 0.3);
    g.linearRampToValueAtTime(MUSIC_DUCKED, at - 0.02);
    // Hold the dip while the strike rings out, then swell back over a second.
    const hold = Math.max(0.8, duration - 0.3);
    g.setValueAtTime(MUSIC_DUCKED, at + hold);
    g.linearRampToValueAtTime(MUSIC_LEVEL, at + hold + 1.0);
  }

  /** The biwa strike: public/audio/biwa_audio.mp3, or the synthesised phrase if that file fails. */
  async loadBiwa() {
    if (!this.ctx || this.biwaBuffer) return;
    try {
      const r = await fetch(BIWA_URL);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      if ((r.headers.get('content-type') || '').includes('text/html')) throw new Error('file not found');
      this.biwaBuffer = await this.ctx.decodeAudioData(await r.arrayBuffer());
      this.biwaSource = 'file';
    } catch (err) {
      console.info('[audio] biwa_audio.mp3 unavailable, using the synthesised biwa:', err?.message);
      this.renderBiwa();
      this.biwaSource = 'synth';
    }
  }

  renderBiwa() {
    if (!this.ctx || this.biwaBuffer) return;
    const phrase = renderBiwaPhrase(this.ctx.sampleRate);
    const b = this.ctx.createBuffer(2, phrase.left.length, phrase.sampleRate);
    b.copyToChannel(phrase.left, 0);
    b.copyToChannel(phrase.right, 1);
    this.biwaBuffer = b;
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
    if (!Ctx) {
      this.started = true;
      this.startBiwaClock();
      return null;
    }
    this.ctx = new Ctx();
    // Resume synchronously inside the gesture where possible.
    this.ctx.resume?.();
    this.started = true;

    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    // Gentle limiter so the loud biwa strike never clips.
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -4;
    this.limiter.knee.value = 6;
    this.limiter.ratio.value = 8;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.25;
    this.master.connect(this.limiter).connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = MUSIC_LEVEL;
    this.musicGain.connect(this.master);
    this.biwaGain = this.ctx.createGain();
    this.biwaGain.gain.value = BIWA_LEVEL;
    this.biwaGain.connect(this.master);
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
    this.defaultBuffer = buffer;
    this.trackCache.set(DEFAULT_TRACK, Promise.resolve(buffer));
    this.currentTrack = DEFAULT_TRACK;
    this.playLoop();
    if (this.pendingTrack) this.setTrack(this.pendingTrack);
    // Load the biwa strike off the critical path, then start the 30 s clock.
    setTimeout(() => {
      this.loadBiwa().catch((err) => console.info('[audio] biwa unavailable; the castle still turns on schedule', err?.message));
    }, 200);
    this.startBiwaClock();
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
    const g = this.ctx.createGain();
    src.connect(g).connect(this.musicGain);
    this.loopStartTime = this.ctx.currentTime + 0.05;
    src.start(this.loopStartTime);
    this.musicSource = src;
    this.musicSourceGain = g;
  }

  /** Fetch, decode and loop-prepare a track (cached per URL). */
  loadTrack(url) {
    if (!this.trackCache.has(url)) {
      const p = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          if ((r.headers.get('content-type') || '').includes('text/html')) throw new Error('file not found');
          return r.arrayBuffer();
        })
        .then((bytes) => this.ctx.decodeAudioData(bytes))
        .then((decoded) => this.makeSeamless(decoded));
      p.catch(() => this.trackCache.delete(url)); // allow a retry later
      this.trackCache.set(url, p);
    }
    return this.trackCache.get(url);
  }

  /**
   * Switch the looping music to `url` (null = the castle theme) with a
   * crossfade. Rapid calls are fine: only the latest request wins.
   */
  async setTrack(url, fade = 1.2) {
    const target = url || DEFAULT_TRACK;
    if (!this.ctx || !this.defaultBuffer) {
      this.pendingTrack = target; // applied once the music has started
      return;
    }
    if (target === this.currentTrack && !this.loadingTrack) return;
    this.loadingTrack = target;
    let buffer;
    try {
      buffer = await this.loadTrack(target);
    } catch (err) {
      console.info(`[audio] could not load "${target}", keeping the current music:`, err?.message);
      if (this.loadingTrack === target) this.loadingTrack = null;
      return;
    }
    if (this.loadingTrack !== target) return; // superseded by a newer request
    this.loadingTrack = null;
    if (target === this.currentTrack) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Fade the old loop out…
    const oldSrc = this.musicSource;
    const oldGain = this.musicSourceGain;
    if (oldGain) {
      oldGain.gain.cancelScheduledValues(t);
      oldGain.gain.setValueAtTime(oldGain.gain.value, t);
      oldGain.gain.linearRampToValueAtTime(0, t + fade);
      oldSrc?.stop(t + fade + 0.05);
    }
    // …and the new one in, from its beginning.
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + fade);
    src.connect(g).connect(this.musicGain);
    src.start(t);
    this.musicSource = src;
    this.musicSourceGain = g;
    this.buffer = buffer;
    this.currentTrack = target;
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
