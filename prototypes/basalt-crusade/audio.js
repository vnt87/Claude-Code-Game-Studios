// ---------------------------------------------------------------------------
// Audio: synthesised SFX + procedural music beds. No audio assets at all -
// everything is WebAudio, scheduled on the audio clock. Toggle with M.
// ---------------------------------------------------------------------------

const SFX = {
  ctx: null, on: true, master: null, noiseBuf: null,

  ensure() {
    if (!SFX.ctx) {
      try {
        SFX.ctx = new (window.AudioContext || window.webkitAudioContext)();
        SFX.master = SFX.ctx.createGain();
        SFX.master.gain.value = CONFIG.AUDIO.MASTER;
        SFX.master.connect(SFX.ctx.destination);
        // shared white-noise buffer
        const len = SFX.ctx.sampleRate * 0.5;
        SFX.noiseBuf = SFX.ctx.createBuffer(1, len, SFX.ctx.sampleRate);
        const d = SFX.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { SFX.ctx = null; }
    }
    if (SFX.ctx && SFX.ctx.state === 'suspended') SFX.ctx.resume();
  },

  now() { return SFX.ctx ? SFX.ctx.currentTime : 0; },

  // --- generated files (ElevenLabs MCP) with synth fallback -------------------
  // Each sound tries assets/audio/<name>.mp3 first (small pool so overlaps
  // ring); when the file is missing the synth below takes over.
  files: {},

  fileEl(name) {
    let f = SFX.files[name];
    if (f === undefined) {
      f = SFX.files[name] = { missing: false, els: [], i: 0 };
      for (let k = 0; k < 3; k++) {
        const el = new Audio('assets/audio/' + name + '.mp3');
        el.preload = 'auto';
        el.onerror = () => { f.missing = true; };
        f.els.push(el);
      }
    }
    return f;
  },

  file(name) {
    const f = SFX.fileEl(name);
    if (f.missing) return false;
    const el = f.els[f.i];
    f.i = (f.i + 1) % f.els.length;
    try {
      el.currentTime = 0;
      return { el: el };
    } catch (e) { return false; }
  },

  // Play a generated file with per-call volume / pitch options.
  play(name, opts) {
    const f = SFX.file(name);
    if (!f) return false;
    f.el.volume = opts && opts.vol != null ? opts.vol : 0.85;
    f.el.playbackRate = opts && opts.rate ? opts.rate : 1;
    const p = f.el.play();
    if (p && p.catch) p.catch(() => {});
    return true;
  },

  // One enveloped oscillator. slideTo ramps the pitch over the note.
  toneAt(t, freq, dur, type, vol, slideTo, attack) {
    if (!SFX.ctx) return;
    const o = SFX.ctx.createOscillator();
    const g = SFX.ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const a = attack || 0.008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(SFX.master);
    o.start(t); o.stop(t + dur + 0.03);
  },
  noiseAt(t, dur, vol, filterType, freq, q) {
    if (!SFX.ctx) return;
    const src = SFX.ctx.createBufferSource();
    src.buffer = SFX.noiseBuf;
    const f = SFX.ctx.createBiquadFilter();
    f.type = filterType || 'lowpass';
    f.frequency.value = freq || 800;
    f.Q.value = q || 1;
    const g = SFX.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(SFX.master);
    src.start(t); src.stop(t + dur + 0.03);
  },

  // --- immediate one-shots: generated file first, synth as fallback -----------
  click() { if (this.play('sfx_click')) return; this.toneAt(this.now(), 660, 0.06, 'square', 0.05, 880); },
  step() { if (this.play('sfx_step', { vol: 0.35 })) return; this.noiseAt(this.now(), 0.05, 0.045, 'lowpass', 320); },
  thud() {
    if (this.play('sfx_thud', { vol: 0.9 })) return;
    this.toneAt(this.now(), 90, 0.12, 'sine', 0.12, 45);
    this.noiseAt(this.now(), 0.08, 0.06, 'lowpass', 220);
  },
  hit() {
    if (this.play('sfx_hit', { vol: 0.8, rate: 1.4 })) return;
    this.noiseAt(this.now(), 0.09, 0.09, 'bandpass', 900, 1.2);
    this.toneAt(this.now(), 140, 0.1, 'sawtooth', 0.07, 70);
  },
  slash() {
    if (this.play('sfx_slash')) return;
    this.noiseAt(this.now(), 0.12, 0.08, 'bandpass', 1600, 2);
    this.toneAt(this.now(), 520, 0.08, 'square', 0.04, 240);
  },
  plasma() {
    if (this.play('sfx_plasma')) return;
    this.toneAt(this.now(), 880, 0.16, 'sawtooth', 0.06, 180);
    this.noiseAt(this.now(), 0.1, 0.04, 'highpass', 2000);
  },
  stomp() {
    if (this.play('sfx_stomp')) return;
    this.toneAt(this.now(), 70, 0.22, 'sine', 0.14, 38);
    this.noiseAt(this.now(), 0.12, 0.07, 'lowpass', 260);
  },
  heal() {
    if (this.play('sfx_heal', { vol: 0.7 })) return;
    const n = this.now();
    this.toneAt(n, 660, 0.1, 'triangle', 0.05);
    this.toneAt(n + 0.08, 880, 0.1, 'triangle', 0.05);
    this.toneAt(n + 0.16, 1320, 0.16, 'triangle', 0.05);
  },
  death() {
    if (this.play('sfx_death', { vol: 0.7 })) return;
    this.toneAt(this.now(), 280, 0.35, 'sawtooth', 0.07, 60);
    this.noiseAt(this.now(), 0.25, 0.05, 'lowpass', 500);
  },
  roar() {
    if (this.play('sfx_roar', { vol: 0.8 })) return;
    const n = this.now();
    this.toneAt(n, 95, 0.5, 'sawtooth', 0.09, 48);
    this.toneAt(n, 97, 0.5, 'sawtooth', 0.07, 50);
    this.noiseAt(n, 0.4, 0.05, 'lowpass', 400);
  },
  ability() { if (this.play('sfx_ability', { vol: 0.6 })) return; this.toneAt(this.now(), 440, 0.14, 'triangle', 0.08, 660); },
  tick() { this.toneAt(this.now(), 1200, 0.03, 'square', 0.03); },
  win() {
    if (this.play('sfx_win')) return;
    const n = this.now();
    this.toneAt(n, 523, 0.15, 'triangle', 0.09);
    this.toneAt(n + 0.14, 659, 0.15, 'triangle', 0.09);
    this.toneAt(n + 0.28, 784, 0.3, 'triangle', 0.09);
  },
  lose() {
    if (this.play('sfx_lose')) return;
    const n = this.now();
    this.toneAt(n, 330, 0.2, 'sawtooth', 0.07);
    this.toneAt(n + 0.2, 220, 0.35, 'sawtooth', 0.07);
  }
};

// --- procedural music beds ------------------------------------------------------
// Three 32-step loops (eighth notes). Scheduler runs off the audio clock with
// a short lookahead, called from the frame loop - never from setTimeout.

function m2f(m) { return 440 * Math.pow(2, (m - 69) / 12); }

const TRACKS = {
  // slow dark pads over a root pulse - Am / F / C / G
  menu: {
    bpm: 74,
    play(t, step) {
      const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
      const bar = (step >> 3) & 3;
      if (step % 8 === 0) {
        for (const n of chords[bar]) SFX.toneAt(t, m2f(n), 2.4, 'triangle', 0.026, 0, 0.4);
        SFX.toneAt(t, m2f(chords[bar][0] - 12), 1.8, 'sine', 0.05);
      }
      if (step % 8 === 4) SFX.noiseAt(t, 0.5, 0.012, 'highpass', 5000);
    }
  },
  // driving bass pulse + hats + pentatonic arp
  battle: {
    bpm: 116,
    play(t, step) {
      const roots = [45, 45, 48, 43];
      const root = roots[(step >> 3) & 3];
      SFX.toneAt(t, m2f(root), 0.12, 'sawtooth', 0.034);
      if (step % 4 === 0) SFX.toneAt(t, 120, 0.1, 'sine', 0.085, 40);
      if (step % 2 === 1) SFX.noiseAt(t, 0.03, 0.018, 'highpass', 6000);
      const arp = [0, 3, 7, 10, 12, 10, 7, 3];
      SFX.toneAt(t, m2f(root + 12 + arp[step % 8]), 0.14, 'square', 0.02);
    }
  },
  // battle, heavier: drone + double-time feel
  boss: {
    bpm: 132,
    play(t, step) {
      const roots = [41, 41, 44, 39];
      const root = roots[(step >> 3) & 3];
      SFX.toneAt(t, m2f(root), 0.11, 'sawtooth', 0.038);
      if (step % 4 === 0) SFX.toneAt(t, 130, 0.1, 'sine', 0.09, 42);
      if (step % 2 === 1) SFX.noiseAt(t, 0.03, 0.02, 'highpass', 6500);
      if (step % 16 === 0) SFX.toneAt(t, m2f(root - 12), 1.6, 'sawtooth', 0.035);
      const arp = [0, 3, 7, 12, 10, 7, 3, 0];
      SFX.toneAt(t, m2f(root + 12 + arp[step % 8]), 0.12, 'square', 0.022);
    }
  }
};

const Music = {
  track: null, nextT: 0, step: 0,
  fileEls: {}, curEl: null, vol: 0.45,

  set(track) {
    if (this.track === track) return;
    this.track = track;
    this.step = 0;
    this.nextT = 0;
    if (this.curEl) { this.curEl.pause(); this.curEl = null; }
    let el = this.fileEls[track];
    if (el === undefined) {
      // generated bed (ElevenLabs) when the file exists; synth otherwise
      el = new Audio('assets/audio/music_' + track + '.mp3');
      el.loop = true;
      el.preload = 'auto';
      el.volume = Music.vol;
      el.onerror = () => { this.fileEls[track] = null; };
      this.fileEls[track] = el;
    }
    if (el) {
      this.curEl = el;
      const p = el.play();
      if (p && p.catch) p.catch(() => {});
    }
  },

  setVolume(v) {
    Music.vol = v;
    for (const k in Music.fileEls) {
      const el = Music.fileEls[k];
      if (el) el.volume = v;
    }
    if (Music.curEl) Music.curEl.volume = v;
  },

  update() {
    if (this.curEl) {
      if (!SFX.on) { if (!this.curEl.paused) this.curEl.pause(); return; }
      if (this.curEl.error) {
        this.curEl = null;                       // no file - fall through to synth
      } else {
        // retry until the first user gesture unlocks autoplay
        if (this.curEl.paused) {
          const p = this.curEl.play();
          if (p && p.catch) p.catch(() => {});
        }
        return;
      }
    }
    if (!this.track || !SFX.ctx || !SFX.on) return;
    const ac = SFX.ctx;
    if (!this.nextT) this.nextT = ac.currentTime + 0.06;
    const tr = TRACKS[this.track];
    const spb = 60 / tr.bpm / 2;             // eighth-note spacing
    const ahead = ac.currentTime + 0.3;
    while (this.nextT < ahead) {
      tr.play(this.nextT, this.step);
      this.nextT += spb;
      this.step = (this.step + 1) % 32;
    }
  }
};