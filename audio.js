'use strict';

// Synthesized mechanical brass cage, ceramic ball, wooden stamp and chime sounds.
// Zero external audio assets and zero silent keep-alive oscillators.
const BingoAudio = (() => {
  let ctx = null;
  let noiseBuf = null;
  let enabled = true;

  function ensureContext() {
    if (!enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
      if (!noiseBuf && ctx) {
        const len = Math.floor(ctx.sampleRate * 0.25);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function suspend() {
    try {
      if (ctx && ctx.state === 'running') {
        const res = ctx.suspend();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch { /* ignore */ }
  }

  function setEnabled(on) {
    enabled = Boolean(on);
    if (!enabled) suspend();
  }

  function isEnabled() {
    return enabled;
  }

  function playMetallicClick(t, freq, gainPeak, dur) {
    const c = ctx;
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.58), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  function playNoiseBurst(t, centerFreq, q, gainPeak, dur) {
    const c = ctx;
    if (!c || !noiseBuf) return;
    const noiseNode = c.createBufferSource();
    noiseNode.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, t);
    filter.Q.setValueAtTime(q, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    noiseNode.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    noiseNode.start(t, Math.random() * 0.12, dur + 0.01);
  }

  function playCrankTick() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    playMetallicClick(now, 1550 + Math.random() * 280, 0.045, 0.028);
    playNoiseBurst(now, 3200, 6, 0.03, 0.02);
  }

  function playWireRattle(intensity = 0.7) {
    const c = ensureContext();
    if (!c) return;
    const clamped = Math.max(0.15, Math.min(1, intensity));
    const now = c.currentTime;
    const hits = Math.random() < 0.5 ? 2 : 1;
    for (let i = 0; i < hits; i++) {
      const t = now + i * (0.018 + Math.random() * 0.028);
      // Ceramic clink partial
      playMetallicClick(t, 1250 + Math.random() * 1400, 0.042 * clamped, 0.032 + Math.random() * 0.025);
      // Wire cage ping
      playMetallicClick(t + 0.004, 2400 + Math.random() * 900, 0.018 * clamped, 0.05);
      playNoiseBurst(t, 2900 + Math.random() * 1200, 4.5, 0.03 * clamped, 0.028);
    }
  }

  function playBallDrop() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Gate metallic latch clink
    playMetallicClick(now, 1880, 0.08, 0.075);
    playMetallicClick(now + 0.012, 2920, 0.045, 0.11);
    playNoiseBurst(now, 2400, 3.2, 0.05, 0.05);
    // Ceramic ball settling twice into wooden tray
    playMetallicClick(now + 0.11, 860, 0.11, 0.06);
    playNoiseBurst(now + 0.11, 680, 1.8, 0.08, 0.045);
    playMetallicClick(now + 0.21, 940, 0.065, 0.045);
    playMetallicClick(now + 0.275, 1020, 0.032, 0.035);
  }

  function playStamp() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Soft rubber-and-wood hanko press thud
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.075);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.1);
    playNoiseBurst(now, 520, 1.2, 0.075, 0.05);
  }

  function playUnstamp() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    playMetallicClick(now, 520, 0.045, 0.04);
    playNoiseBurst(now, 1400, 2.2, 0.025, 0.03);
  }

  function playShuffle() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    for (let i = 0; i < 4; i++) {
      playNoiseBurst(now + i * 0.035, 1800 + i * 320, 2.2, 0.035, 0.032);
    }
  }

  function playBingoChime() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = c.createOscillator();
      const harm = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      harm.frequency.setValueAtTime(freq * 2, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(i === 3 ? 0.11 : 0.085, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      const hg = c.createGain();
      hg.gain.setValueAtTime(0.2, t);
      osc.connect(g);
      harm.connect(hg);
      hg.connect(g);
      g.connect(c.destination);
      osc.start(t);
      harm.start(t);
      osc.stop(t + 0.58);
      harm.stop(t + 0.58);
    });
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
    });
  }

  return {
    setEnabled,
    isEnabled,
    suspend,
    playCrankTick,
    playWireRattle,
    playBallDrop,
    playStamp,
    playUnstamp,
    playShuffle,
    playBingoChime
  };
})();
