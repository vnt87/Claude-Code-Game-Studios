// ---------------------------------------------------------------------------
// FX: particles, hit-stop, press feedback, easing, screen transitions and
// ambient world dressing. Everything is pooled/capped - no per-frame allocs
// beyond the particle list itself.
// ---------------------------------------------------------------------------

function clamp01(k) { return k < 0 ? 0 : (k > 1 ? 1 : k); }
function easeOutCubic(k) { k = clamp01(k); return 1 - Math.pow(1 - k, 3); }
function easeOutBack(k) {
  k = clamp01(k);
  const c = 1.70158, x = k - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
}

// --- press feedback (buttons dip while held) ---------------------------------

const Press = { x: -999, y: -999, t: 9 };

function pressAmtRect(x, y, w, h) {
  if (Press.t > 0.16) return 0;
  return (x <= Press.x && Press.x <= x + w && y <= Press.y && Press.y <= y + h)
    ? 1 - Press.t / 0.16 : 0;
}

function pressAmtCircle(cx, cy, r) {
  if (Press.t > 0.16) return 0;
  const dx = Press.x - cx, dy = Press.y - cy;
  return (dx * dx + dy * dy <= r * r) ? 1 - Press.t / 0.16 : 0;
}

// --- particles ----------------------------------------------------------------

const FX = {
  parts: [],
  hitStop: 0,

  reset() { this.parts.length = 0; this.hitStop = 0; },

  add(p) { if (this.parts.length < CONFIG.FX.MAX_PARTS) this.parts.push(p); },

  sparks(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 160;
      this.add({ type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        t: 0, life: 0.3 + Math.random() * 0.25, size: 2 + Math.random() * 2,
        c: color || '#ffd75e', grav: 340, drag: 0.98 });
    }
  },

  smoke(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.add({ type: 'smoke', x: x + (Math.random() - 0.5) * 22,
        y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 24,
        vy: -18 - Math.random() * 26, t: 0, life: 0.7 + Math.random() * 0.5,
        size: 7 + Math.random() * 9, c: '165,165,175', grav: -8, drag: 0.99 });
    }
  },

  dust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.add({ type: 'smoke', x: x + (Math.random() - 0.5) * 26, y,
        vx: (Math.random() - 0.5) * 44, vy: -8 - Math.random() * 14, t: 0,
        life: 0.4 + Math.random() * 0.3, size: 4 + Math.random() * 5,
        c: '195,185,155', grav: 0, drag: 0.96 });
    }
  },

  motes(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.add({ type: 'mote', x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 10,
        vy: -30 - Math.random() * 30, t: 0, life: 0.8 + Math.random() * 0.5,
        size: 2.5 + Math.random() * 2, c: '#7dff9a', grav: 0, drag: 0.99 });
    }
  },

  ember(x, y) {
    this.add({ type: 'ember', x: x + (Math.random() - 0.5) * 24, y,
      vx: (Math.random() - 0.5) * 14, vy: -16 - Math.random() * 26, t: 0,
      life: 1.2 + Math.random() * 0.8, size: 1.6 + Math.random() * 1.6,
      c: '#ff9a3c', grav: 0, drag: 0.995, ph: Math.random() * 6.28 });
  },

  flyAt(x, y) {
    this.add({ type: 'fly', x, y, vx: (Math.random() - 0.5) * 16,
      vy: (Math.random() - 0.5) * 10, t: 0, life: 2.5 + Math.random() * 1.5,
      size: 2, c: '#d8ff7a', grav: 0, drag: 1, ph: Math.random() * 6.28 });
  },

  ring(x, y, r1, color) {
    this.add({ type: 'ring', x, y, vx: 0, vy: 0, t: 0, life: 0.4, size: 6,
      c: color || '#7fd4ff', r1: r1 || 70, grav: 0, drag: 1 });
  },

  update(dt) {
    const ps = this.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.t += dt;
      if (p.t >= p.life) { ps.splice(i, 1); continue; }
      if (p.type === 'fly') {
        p.x += Math.cos(p.t * 2 + p.ph) * 14 * dt + p.vx * dt;
        p.y += Math.sin(p.t * 3 + p.ph) * 10 * dt + p.vy * dt;
      } else {
        p.vy += (p.grav || 0) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.drag && p.drag !== 1) {
          const d = Math.pow(p.drag, dt * 60);
          p.vx *= d; p.vy *= d;
        }
      }
    }
    if (Press.t < 9) Press.t += dt;
  },

  draw(ctx) {
    for (const p of this.parts) {
      const k = p.t / p.life;
      if (p.type === 'spark') {
        ctx.strokeStyle = p.c; ctx.globalAlpha = 1 - k;
        ctx.lineWidth = p.size * 0.8;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
      } else if (p.type === 'smoke') {
        ctx.globalAlpha = (1 - k) * 0.5;
        ctx.fillStyle = 'rgba(' + p.c + ',1)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + k * 0.9), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'ember') {
        const fl = 0.6 + 0.4 * Math.sin(p.t * 18 + p.ph);
        ctx.globalAlpha = (1 - k) * fl;
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'mote') {
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = (1 - k) * 0.35;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'fly') {
        const fl = 0.4 + 0.6 * Math.sin(p.t * 6 + p.ph);
        ctx.globalAlpha = Math.min(1, (1 - k) * 2) * fl;
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'ring') {
        const r = p.size + (p.r1 - p.size) * easeOutCubic(k);
        ctx.globalAlpha = (1 - k) * 0.8;
        ctx.strokeStyle = p.c; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
};

// --- screen wipe transition ----------------------------------------------------

const Trans = {
  active: false, t: 0, dur: 0.32, cb: null, fired: false,

  start(cb) {
    if (this.active) return;
    this.active = true; this.t = 0; this.cb = cb; this.fired = false;
  },

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    if (!this.fired && this.t >= this.dur) {
      this.fired = true;
      if (this.cb) this.cb();
    }
    if (this.t >= this.dur * 2) this.active = false;
  },

  draw(ctx) {
    if (!this.active) return;
    let k = this.t < this.dur ? this.t / this.dur : 1 - (this.t - this.dur) / this.dur;
    k = clamp01(k);
    k = k * k * (3 - 2 * k);           // smoothstep
    const h = CONFIG.HEIGHT * k / 2;
    ctx.fillStyle = '#050c18';
    ctx.fillRect(0, 0, CONFIG.WIDTH, h);
    ctx.fillRect(0, CONFIG.HEIGHT - h, CONFIG.WIDTH, h);
    ctx.fillStyle = CONFIG.COLORS.gold;
    ctx.fillRect(0, h - 3, CONFIG.WIDTH, 3);
    ctx.fillRect(0, CONFIG.HEIGHT - h, CONFIG.WIDTH, 3);
  }
};

// --- ambient world dressing (god rays + foliage vignette) ----------------------

function drawGodRays(ctx) {
  const time = performance.now() / 1000;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const x = 110 + i * 160 + Math.sin(time * 0.15 + i * 2.1) * 30;
    const g = ctx.createLinearGradient(x, 0, x + 60, CONFIG.HEIGHT * 0.75);
    g.addColorStop(0, 'rgba(140,220,160,0.10)');
    g.addColorStop(1, 'rgba(140,220,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 20, 0); ctx.lineTo(x + 50, 0);
    ctx.lineTo(x + 130, CONFIG.HEIGHT * 0.75);
    ctx.lineTo(x + 10, CONFIG.HEIGHT * 0.75);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFoliage(ctx) {
  const time = performance.now() / 1000;
  const rng = mulberry32(7);           // same blobs every frame; sway animates
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const top = i < 13;
    const x = rng() * CONFIG.WIDTH;
    const baseY = top ? rng() * 64 - 18 : CONFIG.HEIGHT - 26 + rng() * 56;
    const r = 26 + rng() * 40;
    const tilt = rng() * Math.PI;
    const sway = Math.sin(time * 0.7 + i * 1.7) * 3;
    ctx.fillStyle = (i % 2) ? 'rgba(23,50,25,0.9)' : 'rgba(33,68,33,0.85)';
    ctx.beginPath();
    ctx.ellipse(x + sway, baseY, r, r * 0.62, tilt, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}