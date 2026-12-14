// ---------------------------------------------------------------------------
// Asset loading + shared drawing helpers (panels, buttons, ribbons, hexes).
// ---------------------------------------------------------------------------

const Assets = {
  imgs: {},       // key -> HTMLImageElement | null (null = failed, use fallback)
  sprites: {},    // key -> processed canvas (white background removed)

  load(keys, done) {
    let pending = keys.length;
    if (!pending) { done(); return; }
    for (const k of keys) {
      const img = new Image();
      img.onload = () => {
        Assets.imgs[k] = img;
        if (--pending <= 0) done();
      };
      img.onerror = () => {
        Assets.imgs[k] = null;
        if (--pending <= 0) done();
      };
      img.src = 'assets/' + k + '.png';
    }
  },

  // Processed sprite: near-white pixels connected to the image border become
  // transparent, so white-background generations sit cleanly on the board.
  // Under file:// getImageData can taint, in which case the (already
  // pre-processed by tools/strip-white.js) image is used as-is.
  sprite(key) {
    if (Assets.sprites[key] !== undefined) return Assets.sprites[key];
    const img = Assets.imgs[key];
    if (!img) { Assets.sprites[key] = null; return null; }
    let c;
    try {
      c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const w = c.width, h = c.height;
      const d = g.getImageData(0, 0, w, h);
      const data = d.data;
      const nearWhite = (i) => data[i * 4 + 3] > 30 &&
        data[i * 4] > 225 && data[i * 4 + 1] > 225 && data[i * 4 + 2] > 225;
      const visited = new Uint8Array(w * h);
      const stack = [];
      const push = (i) => { if (!visited[i] && nearWhite(i)) { visited[i] = 1; stack.push(i); } };
      for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
      for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
      while (stack.length) {
        const i = stack.pop();
        data[i * 4 + 3] = 0;
        const x = i % w, y = (i / w) | 0;
        if (x > 0) push(i - 1);
        if (x < w - 1) push(i + 1);
        if (y > 0) push(i - w);
        if (y < h - 1) push(i + w);
      }
      g.putImageData(d, 0, 0);
    } catch (e) {
      Assets.sprites[key] = img;   // tainted canvas - use the raw image
      return img;
    }
    Assets.sprites[key] = c;
    return c;
  }
};

// --- low level helpers ------------------------------------------------------

// Proportional 9-slice: corners keep a fixed fraction of the destination,
// edges and centre stretch. fx/fy are the corner fractions (e.g. 0.14).
function drawSlice9(ctx, img, x, y, w, h, fx, fy) {
  const iw = img.width, ih = img.height;
  const cw = w * fx, ch = h * fy;
  const sx = iw * fx, sy = ih * fy;
  // corners
  ctx.drawImage(img, 0, 0, sx, sy, x, y, cw, ch);
  ctx.drawImage(img, iw - sx, 0, sx, sy, x + w - cw, y, cw, ch);
  ctx.drawImage(img, 0, ih - sy, sx, sy, x, y + h - ch, cw, ch);
  ctx.drawImage(img, iw - sx, ih - sy, sx, sy, x + w - cw, y + h - ch, cw, ch);
  // edges
  ctx.drawImage(img, sx, 0, iw - 2 * sx, sy, x + cw, y, w - 2 * cw, ch);
  ctx.drawImage(img, sx, ih - sy, iw - 2 * sx, sy, x + cw, y + h - ch, w - 2 * cw, ch);
  ctx.drawImage(img, 0, sy, sx, ih - 2 * sy, x, y + ch, cw, h - 2 * ch);
  ctx.drawImage(img, iw - sx, sy, sx, ih - 2 * sy, x + w - cw, y + ch, cw, h - 2 * ch);
  // centre
  ctx.drawImage(img, sx, sy, iw - 2 * sx, ih - 2 * sy, x + cw, y + ch, w - 2 * cw, h - 2 * ch);
}

function hexPath(ctx, cx, cy, s) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i + 30);
    const px = cx + s * Math.cos(a), py = cy + s * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function inRect(x, y, rx, ry, rw, rh) {
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
}

function inCircle(x, y, cx, cy, r) {
  const dx = x - cx, dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}
// --- UI pieces (navy panels with gold trim, like the screenshots) -----------

// Diamond corner studs used by panels and ribbons.
function drawCornerStuds(ctx, x, y, w, h, inset) {
  const pts = [
    [x + inset, y + inset], [x + w - inset, y + inset],
    [x + inset, y + h - inset], [x + w - inset, y + h - inset]
  ];
  for (const [sx, sy] of pts) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - 5);
    ctx.lineTo(sx + 5, sy);
    ctx.lineTo(sx, sy + 5);
    ctx.lineTo(sx - 5, sy);
    ctx.closePath();
    const g = ctx.createLinearGradient(sx - 5, sy - 5, sx + 5, sy + 5);
    g.addColorStop(0, CONFIG.COLORS.goldLight);
    g.addColorStop(1, CONFIG.COLORS.goldDark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(40,28,4,0.8)';
    ctx.stroke();
  }
}

function drawPanel(ctx, x, y, w, h, opts = {}) {
  // painted panel texture when the atlas is loaded
  const tex = Assets.imgs[opts.gold ? 'ui_panel_sel' : 'ui_panel'];
  if (tex) {
    ctx.save();
    roundRectPath(ctx, x + 3, y + 6, w, h, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fill();
    drawSlice9(ctx, tex, x, y, w, h, 0.13, 0.16);
    ctx.restore();
    return;
  }
  ctx.save();
  // drop shadow
  roundRectPath(ctx, x + 3, y + 6, w, h, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fill();
  // body
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, CONFIG.COLORS.panelLight);
  g.addColorStop(1, CONFIG.COLORS.panel);
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = g;
  ctx.fill();
  // faint diagonal texture
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let i = -h; i < w; i += 9) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i + h, y + h);
    ctx.stroke();
  }
  // top inner glow
  const tg = ctx.createLinearGradient(0, y, 0, y + 26);
  tg.addColorStop(0, 'rgba(190,220,255,0.10)');
  tg.addColorStop(1, 'rgba(190,220,255,0)');
  ctx.fillStyle = tg;
  ctx.fillRect(x, y, w, 26);
  ctx.restore();
  // gold frame with a light-to-dark gradient stroke
  const fg = ctx.createLinearGradient(0, y, 0, y + h);
  fg.addColorStop(0, opts.gold ? CONFIG.COLORS.goldLight : '#a8862f');
  fg.addColorStop(1, opts.gold ? CONFIG.COLORS.goldDark : '#6d5316');
  roundRectPath(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 9);
  ctx.lineWidth = 3;
  ctx.strokeStyle = fg;
  ctx.stroke();
  // inner hairline
  roundRectPath(ctx, x + 5, y + 5, w - 10, h - 10, 7);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(242,193,78,0.30)';
  ctx.stroke();
  if (!opts.noStuds) drawCornerStuds(ctx, x, y, w, h, 10);
  ctx.restore();
}

function drawRibbon(ctx, x, y, w, h, label, size = 24, opts = {}) {
  // painted banner when the atlas is loaded (tails included in the slice)
  const tex = Assets.imgs[opts.red ? 'ui_ribbon_red' : 'ui_ribbon_blue'];
  if (tex) {
    ctx.save();
    drawSlice9(ctx, tex, x - h * 0.3, y - 4, w + h * 0.6, h + 8, 0.17, 0.3);
    drawLabel(ctx, label, x + w / 2, y + h / 2, size, CONFIG.COLORS.text, 'center');
    ctx.restore();
    return;
  }
  // banner with forked tails and stud pins
  const tail = h * 0.7;
  ctx.save();
  // tails
  for (const side of [-1, 1]) {
    const bx = side < 0 ? x : x + w;
    const dir = side;
    ctx.beginPath();
    ctx.moveTo(bx - dir * 4, y + 4);
    ctx.lineTo(bx + dir * tail, y + 4);
    ctx.lineTo(bx + dir * (tail - h * 0.32), y + h / 2);
    ctx.lineTo(bx + dir * tail, y + h - 4);
    ctx.lineTo(bx - dir * 4, y + h - 4);
    ctx.closePath();
    const tg = ctx.createLinearGradient(0, y, 0, y + h);
    tg.addColorStop(0, '#1d4577');
    tg.addColorStop(1, '#102a4d');
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = CONFIG.COLORS.goldDark;
    ctx.stroke();
  }
  // main band
  roundRectPath(ctx, x, y, w, h, 5);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#33689f');
  g.addColorStop(0.5, '#22508a');
  g.addColorStop(1, '#173a68');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = CONFIG.COLORS.gold;
  ctx.stroke();
  // top sheen
  roundRectPath(ctx, x + 2, y + 2, w - 4, h * 0.4, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  // stud pins where tails meet the band
  for (const sx of [x + 6, x + w - 6]) {
    ctx.beginPath();
    ctx.arc(sx, y + h / 2, 3.4, 0, Math.PI * 2);
    const sg = ctx.createRadialGradient(sx - 1, y + h / 2 - 1, 0.5, sx, y + h / 2, 3.4);
    sg.addColorStop(0, CONFIG.COLORS.goldLight);
    sg.addColorStop(1, CONFIG.COLORS.goldDark);
    ctx.fillStyle = sg;
    ctx.fill();
  }
  drawLabel(ctx, label, x + w / 2, y + h / 2, size, CONFIG.COLORS.text, 'center');
  ctx.restore();
}

function drawBackdrop(ctx, bgKey) {
  const g = ctx.createLinearGradient(0, 0, 0, CONFIG.HEIGHT);
  g.addColorStop(0, CONFIG.COLORS.bgTop);
  g.addColorStop(1, CONFIG.COLORS.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  // painted biome backdrop when the caller has one (battle screens)
  const bg = bgKey ? Assets.imgs[bgKey] : null;
  if (bg && bg.width) {
    const scale = Math.max(CONFIG.WIDTH / bg.width, CONFIG.HEIGHT / bg.height);
    const dw = bg.width * scale, dh = bg.height * scale;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(bg, (CONFIG.WIDTH - dw) / 2, (CONFIG.HEIGHT - dh) / 2, dw, dh);
    ctx.restore();
  }
  // faint star specks (deterministic)
  const rng = mulberry32(99);
  ctx.fillStyle = 'rgba(180,210,255,0.25)';
  for (let i = 0; i < 60; i++) {
    const x = rng() * CONFIG.WIDTH, y = rng() * CONFIG.HEIGHT * 0.5;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  // edge vignette keeps sprites readable over busy backdrops
  const v = ctx.createRadialGradient(270, 430, 260, 270, 480, 640);
  v.addColorStop(0, 'rgba(4,8,16,0)');
  v.addColorStop(1, 'rgba(4,8,16,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
}

function drawLabel(ctx, text, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = weight + ' ' + size + 'px Cinzel, "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(text, x + 1.5, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Small vector glyphs for buttons and stat rows (kind: anvil, swords, gear,
// helm, book, bolt, skull, sword, shield, target, wing).
function drawIcon(ctx, kind, x, y, s, color) {
  // painted icon sprite when the atlas is loaded
  const img = Assets.imgs['ic_' + kind];
  if (img) {
    const sc = (s * 1.6) / Math.max(img.width, img.height);
    ctx.drawImage(img, x - img.width * sc / 2, y - img.height * sc / 2,
      img.width * sc, img.height * sc);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, s * 0.12);
  if (kind === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(s * 0.15, -s * 0.5);
    ctx.lineTo(-s * 0.25, s * 0.08);
    ctx.lineTo(0, s * 0.08);
    ctx.lineTo(-s * 0.12, s * 0.5);
    ctx.lineTo(s * 0.28, -s * 0.1);
    ctx.lineTo(s * 0.02, -s * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'sword') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, s * 0.35);
    ctx.lineTo(s * 0.3, -s * 0.4);
    ctx.lineTo(s * 0.42, -s * 0.28);
    ctx.lineTo(-s * 0.23, s * 0.47);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, s * 0.18);
    ctx.lineTo(-s * 0.05, s * 0.55);
    ctx.stroke();
  } else if (kind === 'swords') {
    ctx.save(); ctx.rotate(0.6);
    ctx.fillRect(-s * 0.07, -s * 0.5, s * 0.14, s);
    ctx.restore();
    ctx.save(); ctx.rotate(-0.6);
    ctx.fillRect(-s * 0.07, -s * 0.5, s * 0.14, s);
    ctx.restore();
  } else if (kind === 'shield') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.38, -s * 0.42);
    ctx.lineTo(s * 0.38, -s * 0.42);
    ctx.lineTo(s * 0.38, s * 0.05);
    ctx.quadraticCurveTo(s * 0.38, s * 0.42, 0, s * 0.52);
    ctx.quadraticCurveTo(-s * 0.38, s * 0.42, -s * 0.38, s * 0.05);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'target') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, 0); ctx.lineTo(-s * 0.2, 0);
    ctx.moveTo(s * 0.2, 0); ctx.lineTo(s * 0.5, 0);
    ctx.moveTo(0, -s * 0.5); ctx.lineTo(0, -s * 0.2);
    ctx.moveTo(0, s * 0.2); ctx.lineTo(0, s * 0.5);
    ctx.stroke();
  } else if (kind === 'wing') {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.3);
      ctx.quadraticCurveTo(dir * s * 0.5, s * 0.1, dir * s * 0.55, -s * 0.35);
      ctx.quadraticCurveTo(dir * s * 0.25, -s * 0.05, 0, s * 0.05);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'gear') {
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2);
      ctx.fillRect(-s * 0.09, -s * 0.5, s * 0.18, s * 0.2);
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  } else if (kind === 'anvil') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.18);
    ctx.lineTo(s * 0.35, -s * 0.18);
    ctx.quadraticCurveTo(s * 0.55, -s * 0.18, s * 0.5, -s * 0.02);
    ctx.lineTo(s * 0.15, s * 0.08);
    ctx.lineTo(s * 0.2, s * 0.3);
    ctx.lineTo(s * 0.35, s * 0.45);
    ctx.lineTo(-s * 0.35, s * 0.45);
    ctx.lineTo(-s * 0.2, s * 0.3);
    ctx.lineTo(-s * 0.15, s * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'helm') {
    ctx.beginPath();
    ctx.arc(0, -s * 0.05, s * 0.4, Math.PI, 0);
    ctx.lineTo(s * 0.4, s * 0.4);
    ctx.lineTo(-s * 0.4, s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(-s * 0.32, -s * 0.08, s * 0.64, s * 0.14);
    ctx.globalCompositeOperation = 'source-over';
  } else if (kind === 'book') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.3);
    ctx.quadraticCurveTo(-s * 0.35, -s * 0.45, -s * 0.5, -s * 0.3);
    ctx.lineTo(-s * 0.5, s * 0.35);
    ctx.quadraticCurveTo(-s * 0.35, s * 0.2, 0, s * 0.35);
    ctx.quadraticCurveTo(s * 0.35, s * 0.2, s * 0.5, s * 0.35);
    ctx.lineTo(s * 0.5, -s * 0.3);
    ctx.quadraticCurveTo(s * 0.35, -s * 0.45, 0, -s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(-s * 0.04, -s * 0.28, s * 0.08, s * 0.62);
    ctx.globalCompositeOperation = 'source-over';
  } else if (kind === 'skull') {
    ctx.beginPath(); ctx.arc(0, -s * 0.08, s * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-s * 0.2, s * 0.12, s * 0.4, s * 0.26);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(-s * 0.15, -s * 0.1, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.15, -s * 0.1, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

function drawButton(ctx, x, y, w, h, label, size = 22, opts = {}) {
  const p = pressAmtRect(x, y, w, h);
  ctx.save();
  if (p > 0) {
    const s = 1 - 0.06 * p;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(s, s);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }
  // painted button plate when the atlas is loaded
  const tex = Assets.imgs['ui_button'];
  if (tex) {
    roundRectPath(ctx, x + 2, y + 4, w, h, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fill();
    drawSlice9(ctx, tex, x, y, w, h, 0.09, 0.22);
    if (opts.icon) {
      drawIcon(ctx, opts.icon, x + 26, y + h / 2, Math.min(h * 0.5, 22), '#dff5df');
      drawLabel(ctx, label, x + w / 2 + 14, y + h / 2, size, '#eaffea', 'center', 800);
    } else {
      drawLabel(ctx, label, x + w / 2, y + h / 2, size, '#eaffea', 'center', 800);
    }
    ctx.restore();
    return;
  }
  // drop shadow
  roundRectPath(ctx, x + 2, y + 4, w, h, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();
  // embossed body
  roundRectPath(ctx, x, y, w, h, 8);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#74e879');
  g.addColorStop(0.5, '#2f9e44');
  g.addColorStop(1, '#175f28');
  ctx.fillStyle = g;
  ctx.fill();
  // glossy top strip
  roundRectPath(ctx, x + 3, y + 3, w - 6, h * 0.42, 5);
  const gl = ctx.createLinearGradient(0, y, 0, y + h * 0.45);
  gl.addColorStop(0, 'rgba(255,255,255,0.34)');
  gl.addColorStop(1, 'rgba(255,255,255,0.04)');
  ctx.fillStyle = gl;
  ctx.fill();
  // gold bevel + inner shadow line
  roundRectPath(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 7);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = CONFIG.COLORS.gold;
  ctx.stroke();
  roundRectPath(ctx, x + 4, y + 4, w - 8, h - 8, 5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(10,40,16,0.5)';
  ctx.stroke();
  // side rivets
  for (const sx of [x + 10, x + w - 10]) {
    ctx.beginPath();
    ctx.arc(sx, y + h / 2, 2.6, 0, Math.PI * 2);
    const rg = ctx.createRadialGradient(sx - 1, y + h / 2 - 1, 0.4, sx, y + h / 2, 2.6);
    rg.addColorStop(0, CONFIG.COLORS.goldLight);
    rg.addColorStop(1, CONFIG.COLORS.goldDark);
    ctx.fillStyle = rg;
    ctx.fill();
  }
  if (opts.icon) {
    drawIcon(ctx, opts.icon, x + 26, y + h / 2, Math.min(h * 0.5, 22), '#dff5df');
    drawLabel(ctx, label, x + w / 2 + 14, y + h / 2, size, '#eaffea', 'center', 800);
  } else {
    drawLabel(ctx, label, x + w / 2, y + h / 2, size, '#eaffea', 'center', 800);
  }
  ctx.restore();
}
function drawCircleButton(ctx, x, y, r, opts = {}) {
  const pc = pressAmtCircle(x, y, r);
  ctx.save();
  if (pc > 0) {
    const s = 1 - 0.07 * pc;
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.translate(-x, -y);
  }
  // painted disc (END TURN / ability) when the atlas is loaded
  const disc = opts.disc ? Assets.imgs[opts.disc] : null;
  if (disc) {
    ctx.beginPath();
    ctx.arc(x + 2, y + 4, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fill();
    const ds = (r + 6) * 2 / Math.min(disc.width, disc.height);
    ctx.drawImage(disc, x - disc.width * ds / 2, y - disc.height * ds / 2,
      disc.width * ds, disc.height * ds);
    if (opts.label) {
      drawLabel(ctx, opts.label, x, y + (opts.sub ? -8 : 0), opts.size || 16,
        opts.discColor || '#eaffea', 'center', 800);
    }
    if (opts.sub) {
      drawLabel(ctx, opts.sub, x, y + 10, 12, opts.discColor || '#eaffea', 'center', 700);
    }
    if (opts.cooldown) {
      const frac = opts.cooldown.frac;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.closePath();
      ctx.fillStyle = 'rgba(10,15,30,0.72)';
      ctx.fill();
      drawLabel(ctx, String(opts.cooldown.left), x, y, 20, '#fff', 'center', 800);
    }
    ctx.restore();
    return;
  }
  // laurel ring for primary buttons
  if (opts.laurel) {
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, -(r + 7));
      ctx.rotate(0.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 2.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? '#4d8a3c' : '#5da34a';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  // drop shadow
  ctx.beginPath();
  ctx.arc(x + 2, y + 4, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();
  // embossed gold dome
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  g.addColorStop(0, CONFIG.COLORS.goldLight);
  g.addColorStop(0.55, CONFIG.COLORS.gold);
  g.addColorStop(1, '#6d5316');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3a2c08';
  ctx.stroke();
  // inner rim + top sheen
  ctx.beginPath();
  ctx.arc(x, y, r - 6, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,240,200,0.7)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y - r * 0.42, r * 0.62, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fill();
  if (opts.label) {
    drawLabel(ctx, opts.label, x, y + (opts.sub ? -8 : 0), opts.size || 16, '#2a1f05', 'center', 800);
  }
  if (opts.sub) {
    drawLabel(ctx, opts.sub, x, y + 10, 12, '#4a3a10', 'center', 700);
  }
  if (opts.cooldown) {
    const frac = opts.cooldown.frac;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10,15,30,0.72)';
    ctx.fill();
    drawLabel(ctx, String(opts.cooldown.left), x, y, 20, '#fff', 'center', 800);
  }
  ctx.restore();
}

function drawChip(ctx, x, y, w, h, text, chipColor) {
  ctx.save();
  const tex = Assets.imgs['ui_chip'];
  if (tex) {
    roundRectPath(ctx, x + 2, y + 3, w, h, h / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    drawSlice9(ctx, tex, x, y, w, h, 0.3, 0.42);
  } else {
    // shadow + medallion body
    roundRectPath(ctx, x + 2, y + 3, w, h, h / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    roundRectPath(ctx, x, y, w, h, h / 2);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(20,40,70,0.95)');
    g.addColorStop(1, 'rgba(8,18,34,0.95)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = CONFIG.COLORS.gold;
    ctx.stroke();
    roundRectPath(ctx, x + 3, y + 3, w - 6, h * 0.4, h / 3);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fill();
  }
  // gem medallion for the currency
  const mx = x + h / 2, my = y + h / 2, mr = h * 0.32;
  ctx.beginPath();
  ctx.arc(mx, my, mr + 2.5, 0, Math.PI * 2);
  const ring = ctx.createRadialGradient(mx - 2, my - 2, 1, mx, my, mr + 2.5);
  ring.addColorStop(0, CONFIG.COLORS.goldLight);
  ring.addColorStop(1, CONFIG.COLORS.goldDark);
  ctx.fillStyle = ring;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  const gem = ctx.createRadialGradient(mx - mr * 0.4, my - mr * 0.4, 1, mx, my, mr);
  gem.addColorStop(0, '#ffffff');
  gem.addColorStop(0.25, chipColor);
  gem.addColorStop(1, chipColor);
  ctx.fillStyle = gem;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(mx - mr * 0.3, my - mr * 0.35, mr * 0.4, mr * 0.2, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  drawLabel(ctx, text, x + h * 0.85, y + h / 2, 18, CONFIG.COLORS.text);
  ctx.restore();
}

// --- board pieces -----------------------------------------------------------

const TILE_FALLBACK = {
  '.': '#4d7a33', ',': '#a3814e', '=': '#7d8590', 'x': '#4a4f57', '~': '#d8541e',
  'w': '#2a6a8a', 'b': '#8a6a3a'
};

const TILE_TEX = {
  '.': 'hex_grass', ',': 'hex_dirt', '=': 'hex_stone', 'x': 'hex_stone', '~': 'hex_lava'
};

function drawHexTile(ctx, c, r, tileChar) {
  const { x, y } = Hex.center(c, r);
  const s = CONFIG.HEX_SIZE;
  const img = Assets.imgs[TILE_TEX[tileChar]] || null;

  ctx.save();
  hexPath(ctx, x, y, s - 0.5);
  ctx.clip();
  if (img) {
    // cover-fit the tile texture inside the hex bounding box
    const bw = s * Hex.SQRT3, bh = s * 2;
    const scale = Math.max(bw / img.width, bh / img.height);
    const dw = img.width * scale, dh = img.height * scale;
    ctx.drawImage(img, x - dw / 2, y - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = TILE_FALLBACK[tileChar] || TILE_FALLBACK['.'];
    ctx.fillRect(x - s, y - s, s * 2, s * 2);
    // subtle painterly blotches so flat colours do not look dead
    const rng = mulberry32(c * 91 + r * 57);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x - s + rng() * s * 2, y - s + rng() * s * 2, 3 + rng() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (tileChar === 'x') {
    // rock silhouette on the stone tile
    ctx.fillStyle = '#33373d';
    ctx.beginPath();
    ctx.moveTo(x - s * 0.5, y + s * 0.3);
    ctx.lineTo(x - s * 0.2, y - s * 0.45);
    ctx.lineTo(x + s * 0.15, y - s * 0.1);
    ctx.lineTo(x + s * 0.45, y - s * 0.4);
    ctx.lineTo(x + s * 0.55, y + s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (tileChar === '~') {
    // pulsing lava glow
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 400 + c * 2 + r);
    ctx.fillStyle = 'rgba(255,190,60,' + (0.15 + 0.2 * pulse).toFixed(3) + ')';
    ctx.fillRect(x - s, y - s, s * 2, s * 2);
  }
  if (tileChar === 'w') {
    // drifting water ripples
    const t2 = performance.now() / 700;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = y - s * 0.4 + i * s * 0.4 + Math.sin(t2 + i + c) * 3;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.5, yy);
      ctx.quadraticCurveTo(x, yy + 4, x + s * 0.5, yy);
      ctx.stroke();
    }
  }
  if (tileChar === 'b') {
    // bridge planking
    ctx.strokeStyle = 'rgba(60,40,15,0.6)';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      const xx = x + i * s * 0.35;
      ctx.beginPath();
      ctx.moveTo(xx, y - s * 0.7);
      ctx.lineTo(xx, y + s * 0.7);
      ctx.stroke();
    }
  }
  ctx.restore();

  // ambient occlusion inside the tile rim + seam for depth
  const ao = ctx.createRadialGradient(x, y, s * 0.45, x, y, s * 1.02);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(6,10,8,0.38)');
  hexPath(ctx, x, y, s - 0.5);
  ctx.fillStyle = ao;
  ctx.fill();
  hexPath(ctx, x, y, s - 0.5);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(20,30,20,0.55)';
  ctx.stroke();
}

function drawZoneOverlay(ctx, c, r, color) {
  const { x, y } = Hex.center(c, r);
  // soft fill + bright glowing outline (mockup style)
  hexPath(ctx, x, y, CONFIG.HEX_SIZE - 3);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  hexPath(ctx, x, y, CONFIG.HEX_SIZE - 5);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = color.replace(/0\.\d+\)/, '0.95)');
  ctx.stroke();
  ctx.stroke();
  ctx.restore();
}

function drawHPBar(ctx, x, y, w, h, frac, color, ghost) {
  // painted energy fill from the ui atlas, framed by a dark track + gold rails
  const fill = Assets.imgs[color === CONFIG.COLORS.hpEnemy ? 'ui_fill_red' : 'ui_fill_green'];
  const f = Math.max(0, Math.min(1, frac));
  // track
  roundRectPath(ctx, x - 3, y - 2, w + 6, h + 4, 4);
  ctx.fillStyle = 'rgba(30,24,8,0.9)';
  ctx.fill();
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fillStyle = 'rgba(10,14,22,0.9)';
  ctx.fill();
  // ghost trail: the recently lost HP draining away in red
  if (ghost != null && ghost > f + 0.005) {
    roundRectPath(ctx, x + 1.5, y + 1.5,
      (w - 3) * Math.min(1, ghost), h - 3, 2);
    ctx.fillStyle = 'rgba(255,107,94,0.55)';
    ctx.fill();
  }
  if (f > 0) {
    const fw = Math.max(2, (w - 3) * f);
    ctx.save();
    roundRectPath(ctx, x + 1.5, y + 1.5, fw, h - 3, 2);
    ctx.clip();
    if (fill) {
      // tile the painted energy texture, then overlay the gloss
      const scale = (h - 3) / fill.height;
      const tw = fill.width * scale;
      for (let tx = x + 1.5; tx < x + 1.5 + fw; tx += tw) {
        ctx.drawImage(fill, tx, y + 1.5, tw, h - 3);
      }
      const gl = ctx.createLinearGradient(0, y, 0, y + h * 0.5);
      gl.addColorStop(0, 'rgba(255,255,255,0.28)');
      gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(x + 1.5, y + 1.5, fw, (h - 3) * 0.45);
    } else {
      ctx.fillStyle = color;
      ctx.fillRect(x + 1.5, y + 1.5, fw, h - 3);
    }
    ctx.restore();
  }
  // quarter-segment ticks
  if (w >= 40) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const tx = x + (w / 4) * i;
      ctx.beginPath();
      ctx.moveTo(tx, y + 1.5);
      ctx.lineTo(tx, y + h - 1.5);
      ctx.stroke();
    }
  }
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.stroke();
  // gold end caps
  for (const cx of [x - 3, x + w]) {
    roundRectPath(ctx, cx, y - 2, 3, h + 4, 1.5);
    const cg = ctx.createLinearGradient(cx, y, cx + 3, y);
    cg.addColorStop(0, CONFIG.COLORS.goldLight);
    cg.addColorStop(1, CONFIG.COLORS.goldDark);
    ctx.fillStyle = cg;
    ctx.fill();
  }
}

// Soft faction-coloured glow under a unit so it reads on busy backdrops.
function drawFactionGlow(ctx, x, y, side) {
  const s = CONFIG.HEX_SIZE;
  const g = ctx.createRadialGradient(x, y, 4, x, y, s * 1.5);
  const col = side === 'player' ? '87,211,100' : '224,90,70';
  g.addColorStop(0, 'rgba(' + col + ',0.28)');
  g.addColorStop(1, 'rgba(' + col + ',0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.35, s * 1.5, s * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawShadowEllipse(ctx, x, y, w) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.35, 0, 0, Math.PI * 2);
  ctx.fillStyle = CONFIG.COLORS.shadow;
  ctx.fill();
}

// Fallback chibi drawn when a sprite image is missing - keeps the game
// playable even before / without art assets.
function drawChibiFallback(ctx, x, y, unit) {
  const palette = {
    templar: ['#2f6fd0', '#f2c14e'], gunner: ['#3a3f47', '#c03a3a'],
    walker: ['#c07030', '#57d364'], ork: ['#5d9a3c', '#8a5a2c'],
    chaos: ['#a03030', '#2a2a30'], tyrant: ['#7a4aa0', '#4a8a3c']
  }[unit.type] || ['#888888', '#444444'];
  const s = CONFIG.HEX_SIZE;
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.35, s * 0.5, s * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = palette[0];
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - s * 1.05, s * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = palette[1];
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = unit.side === 'player' ? '#7fe3ff' : '#ffdf7f';
  ctx.fillRect(x - s * 0.24, y - s * 1.14, s * 0.48, s * 0.12);
}

// Draw a unit sprite anchored at its hex centre (bottom of sprite near the
// hex bottom), scaled to hex size. Uses the processed transparent sprite.
function drawUnitSprite(ctx, unit, x, y) {
  const spr = Assets.sprite(UNIT_TYPES[unit.type].sprite);
  const s = CONFIG.HEX_SIZE;
  if (spr) {
    const targetW = s * (UNIT_TYPES[unit.type].boss ? 3.4 : 2.5);
    const scale = targetW / spr.width;
    const dw = spr.width * scale, dh = spr.height * scale;
    ctx.drawImage(spr, x - dw / 2, y - dh + s * 0.55, dw, dh);
  } else {
    drawChibiFallback(ctx, x, y, unit);
  }
}
