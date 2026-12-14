// ---------------------------------------------------------------------------
// Campaign select, pre-battle (squad + tier), Characters roster, help.
// ---------------------------------------------------------------------------

// --- campaign -----------------------------------------------------------------

const CAMPAIGN = { cardH: 170, top: 228, gx: 12, gy: 12 };

function campaignRows() { return Math.ceil(MISSIONS.length / 2); }
function camMax() {
  return Math.max(0, CAMPAIGN.top + campaignRows() * (CAMPAIGN.cardH + CAMPAIGN.gy) + 20 - 796);
}

function missionUnlocked(i) {
  if (i === 0) return true;
  return (Game.save.cleared[MISSIONS[i - 1].id] || 0) > 0;
}

function campaignCardRect(i) {
  const col = i % 2, row = (i / 2) | 0;
  return {
    x: 24 + col * (240 + CAMPAIGN.gx),
    y: CAMPAIGN.top + row * (CAMPAIGN.cardH + CAMPAIGN.gy),
    w: 240, h: CAMPAIGN.cardH
  };
}

function drawStars(ctx, x, y, n) {
  const gold = Assets.imgs['ui_star_gold'];
  const empty = Assets.imgs['ui_star_empty'];
  for (let i = 0; i < 3; i++) {
    const tex = i < n ? gold : empty;
    if (tex) {
      const s = 22;
      ctx.drawImage(tex, x + i * 22 - s / 2, y - s / 2, s, s);
      continue;
    }
    ctx.save();
    const filled = i < n;
    if (filled) {
      ctx.shadowColor = 'rgba(242,193,78,0.9)';
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5;
      const r = k % 2 === 0 ? 9 : 4;
      const px = x + i * 22 + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (filled) {
      const g = ctx.createLinearGradient(0, y - 9, 0, y + 9);
      g.addColorStop(0, CONFIG.COLORS.goldLight);
      g.addColorStop(1, CONFIG.COLORS.gold);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    ctx.strokeStyle = filled ? 'rgba(60,40,4,0.8)' : 'rgba(0,0,0,0.4)';
    ctx.stroke();
    ctx.restore();
  }
}

// Ornate divider under section headers (atlas texture or a plain rule).
function drawDivider(ctx, cx, y, w) {
  const img = Assets.imgs['ui_divider'];
  if (img) {
    const s = Math.min(w / img.width, 1);
    ctx.drawImage(img, cx - img.width * s / 2, y - img.height * s / 2,
      img.width * s, img.height * s);
  } else {
    ctx.strokeStyle = 'rgba(242,193,78,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, y);
    ctx.lineTo(cx + w / 2, y);
    ctx.stroke();
  }
}

function drawCampaign(ctx) {
  drawBackdrop(ctx);
  drawChip(ctx, 14, 16, 130, 38, String(Game.save.skulls), CONFIG.COLORS.gold);
  drawChip(ctx, 156, 16, 130, 38, String(Game.save.crystals), CONFIG.COLORS.cyan);
  drawChip(ctx, 298, 16, 150, 38, 'E ' + energyNow() + '/' + CONFIG.ENERGY_MAX,
    CONFIG.COLORS.green);
  // title plaque (painted when available, ribbon otherwise), emblem on top
  const tp = Assets.imgs['ui_title'];
  if (tp) {
    const s = Math.min(400 / tp.width, 84 / tp.height);
    const pw = tp.width * s, ph = tp.height * s;
    ctx.drawImage(tp, 270 - pw / 2, 116, pw, ph);
    drawLabel(ctx, 'BASALT CRUSADE', 270, 116 + ph / 2, 24,
      CONFIG.COLORS.goldLight, 'center', 800);
  } else {
    drawRibbon(ctx, 80, 132, 380, 48, 'BASALT CRUSADE', 26);
  }
  const emb = Assets.imgs['emblem_skull'];
  if (emb) {
    const s = Math.min(70 / emb.width, 70 / emb.height);
    ctx.drawImage(emb, 270 - emb.width * s / 2, 62, emb.width * s, emb.height * s);
  }
  drawLabel(ctx, 'GAUNTLET: ' + (Game.save.arenaRating || 0) + ' [' +
    arenaRankName() + ']  -  ' + (Game.save.arenaWins || 0) + ' arena wins',
    270, 212, 12, CONFIG.COLORS.purple, 'center', 800);

  MISSIONS.forEach(function (m, i) {
    const r0 = campaignCardRect(i);
    const r = { x: r0.x, y: r0.y - Game.cam, w: r0.w, h: r0.h };
    if (r.y + r.h < 96 || r.y > 872) return;
    const unlocked = missionUnlocked(i);
    const stars = Game.save.stars[m.id] || 0;
    const k = easeOutCubic(clamp01((Game.screenT - 0.05 - i * 0.06) / 0.4));
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k * (unlocked ? 1 : 0.55);
    ctx.translate(0, (1 - k) * 40);
    roundRectPath(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.clip();
    const img = Assets.imgs[m.banner];
    if (img) {
      const scale = Math.max(r.w / img.width, r.h / img.height);
      ctx.drawImage(img, r.x + (r.w - img.width * scale) / 2,
        r.y + (r.h - img.height * scale) / 2, img.width * scale, img.height * scale);
    } else {
      const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      g.addColorStop(0, '#274b78');
      g.addColorStop(1, '#101f38');
      ctx.fillStyle = g;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    const g2 = ctx.createLinearGradient(0, r.y + r.h * 0.4, 0, r.y + r.h);
    g2.addColorStop(0, 'rgba(5,10,20,0)');
    g2.addColorStop(1, 'rgba(5,10,20,0.88)');
    ctx.fillStyle = g2;
    ctx.fillRect(r.x, r.y + r.h * 0.4, r.w, r.h * 0.6);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = k * (unlocked ? 1 : 0.55);
    roundRectPath(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.lineWidth = 3;
    ctx.strokeStyle = unlocked ? CONFIG.COLORS.gold : CONFIG.COLORS.goldDark;
    ctx.stroke();
    // gold name plate across the lower card (mockup style)
    const plateY = r.y + r.h - 84;
    roundRectPath(ctx, r.x + 8, plateY, r.w - 16, 26, 4);
    const pg = ctx.createLinearGradient(0, plateY, 0, plateY + 26);
    pg.addColorStop(0, CONFIG.COLORS.goldLight);
    pg.addColorStop(0.5, CONFIG.COLORS.gold);
    pg.addColorStop(1, '#a8862f');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3a2c08';
    ctx.stroke();
    drawLabel(ctx, m.name, r.x + r.w / 2, plateY + 13, 14, '#2a1f05', 'center', 800);
    // star row on a dark plate between name and objective
    const starY = plateY + 40;
    roundRectPath(ctx, r.x + r.w / 2 - 42, starY - 10, 84, 20, 4);
    ctx.fillStyle = 'rgba(8,14,26,0.85)';
    ctx.fill();
    drawStars(ctx, r.x + r.w / 2 - 32, starY, stars);
    // green objective ribbon at the card foot
    const obj = m.objective.type;
    const objText = obj === 'hold' ? 'HOLD ' + m.objective.turns
      : obj === 'zone' ? 'NODES'
      : obj === 'assassinate' ? 'BOSS' : 'SLAY ALL';
    const ry = r.y + r.h - 30;
    roundRectPath(ctx, r.x + r.w / 2 - 66, ry, 132, 20, 4);
    const og = ctx.createLinearGradient(0, ry, 0, ry + 20);
    og.addColorStop(0, '#3fae4e');
    og.addColorStop(1, '#1c6e30');
    ctx.fillStyle = og;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = CONFIG.COLORS.gold;
    ctx.stroke();
    drawLabel(ctx, objText, r.x + r.w / 2, ry + 10, 11, '#eaffea', 'center', 800);
    drawLabel(ctx, '+' + m.rewards.skulls, r.x + r.w - 14, ry + 10, 11,
      CONFIG.COLORS.goldLight, 'right', 800);
    if (!unlocked) {
      drawLabel(ctx, 'LOCKED', r.x + r.w / 2, r.y + r.h / 2 - 20, 15,
        CONFIG.COLORS.text, 'center', 800);
    }
    ctx.restore();
  });

  // fade the scrolling list into the fixed action bar
  const fade = ctx.createLinearGradient(0, 764, 0, 862);
  fade.addColorStop(0, 'rgba(5,12,24,0)');
  fade.addColorStop(1, 'rgba(5,12,24,0.94)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 764, CONFIG.WIDTH, 98);

  const bk = easeOutCubic(clamp01((Game.screenT - 0.4) / 0.4));
  if (bk > 0) {
    ctx.save();
    ctx.globalAlpha = bk;
    drawButton(ctx, 24, 812, 156, 52, 'FORGE', 15, { icon: 'anvil' });
    drawButton(ctx, 192, 812, 156, 52, 'GAUNTLET', 15, { icon: 'swords' });
    drawButton(ctx, 360, 812, 156, 52, 'SETTINGS', 15, { icon: 'gear' });
    drawButton(ctx, 24, 880, 236, 56, 'CHARACTERS', 19, { icon: 'helm' });
    drawButton(ctx, 280, 880, 236, 56, 'HOW TO PLAY', 19, { icon: 'book' });
    ctx.restore();
  }
}

function campaignPointer(x, y) {
  MISSIONS.forEach(function (m, i) {
    const r0 = campaignCardRect(i);
    const r = { x: r0.x, y: r0.y - Game.cam, w: r0.w, h: r0.h };
    if (inRect(x, y, r.x, r.y, r.w, r.h) && missionUnlocked(i)) {
      SFX.click();
      Game.openPre(i);
    }
  });
  if (inRect(x, y, 24, 812, 156, 52)) { SFX.click(); Game.openForge(); }
  if (inRect(x, y, 192, 812, 156, 52)) { SFX.click(); Game.openArena(); }
  if (inRect(x, y, 360, 812, 156, 52)) { SFX.click(); Game.goto('settings'); }
  if (inRect(x, y, 24, 880, 236, 56)) { SFX.click(); Game.goto('roster'); }
  if (inRect(x, y, 280, 880, 236, 56)) { SFX.click(); Game.goto('help'); }
}

// --- pre-battle: squad + tier ----------------------------------------------------

const PRE_TIER = { y: 92, h: 44, w: 156, gap: 12, x0: 24 };
const PRE_CARD = { w: 240, h: 148, gx: 12, gy: 10, x0: 24, y0: 160 };

function preCardRect(i) {
  const col = i % 2, row = (i / 2) | 0;
  return {
    x: PRE_CARD.x0 + col * (PRE_CARD.w + PRE_CARD.gx),
    y: PRE_CARD.y0 + row * (PRE_CARD.h + PRE_CARD.gy),
    w: PRE_CARD.w, h: PRE_CARD.h
  };
}

function drawPrebattle(ctx) {
  const pre = Game.pre;
  const m = pre.mission >= 0 ? MISSIONS[pre.mission] : Game.arenaMission;
  drawBackdrop(ctx);
  drawRibbon(ctx, 60, 16, 420, 46, m.name, 22);
  if (pre.arena) {
    drawLabel(ctx, 'RATING ' + (Game.save.arenaRating || 0) + '  [' +
      arenaRankName() + ']  -  ' + m.sub, 270, 80, 12, CONFIG.COLORS.purple,
      'center', 800);
  } else {
    drawLabel(ctx, m.sub, 270, 80, 13, CONFIG.COLORS.textDim, 'center');
  }

  // tier picker
  TIERS.forEach(function (t, i) {
    const x = PRE_TIER.x0 + i * (PRE_TIER.w + PRE_TIER.gap);
    const sel = pre.tier === t.id;
    roundRectPath(ctx, x, PRE_TIER.y, PRE_TIER.w, PRE_TIER.h, 6);
    if (sel) {
      const g = ctx.createLinearGradient(0, PRE_TIER.y, 0, PRE_TIER.y + PRE_TIER.h);
      g.addColorStop(0, '#63d967');
      g.addColorStop(1, '#1d7a34');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(14,36,64,0.9)';
    }
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = sel ? CONFIG.COLORS.gold : CONFIG.COLORS.goldDark;
    ctx.stroke();
    drawLabel(ctx, t.label, x + PRE_TIER.w / 2, PRE_TIER.y + PRE_TIER.h / 2, 15,
      sel ? '#eaffea' : CONFIG.COLORS.textDim, 'center', 800);
  });

  // squad grid
  drawLabel(ctx, 'MUSTER A COMPANY OF THREE', 270, 146, 15, CONFIG.COLORS.gold,
    'center', 800);
  Game.save.owned.forEach(function (id, i) {
    const t = UNIT_TYPES[id];
    const rec = Game.save.roster[id] || { level: 1, xp: 0 };
    const r = preCardRect(i);
    const slot = pre.squad.indexOf(id);
    const sel = slot >= 0;
    drawPanel(ctx, r.x, r.y, r.w, r.h, { gold: sel });
    const spr = Assets.sprite(t.sprite);
    const px = r.x + 8, py = r.y + 8, pw = 74, ph = r.h - 16;
    roundRectPath(ctx, px, py, pw, ph, 6);
    ctx.fillStyle = 'rgba(6,14,28,0.9)';
    ctx.fill();
    ctx.save();
    roundRectPath(ctx, px, py, pw, ph, 6);
    ctx.clip();
    if (spr) {
      const scale = Math.max(pw / spr.width, ph / spr.height) * 1.1;
      ctx.drawImage(spr, px + (pw - spr.width * scale) / 2,
        py + ph - spr.height * scale, spr.width * scale, spr.height * scale);
    } else {
      drawChibiFallback(ctx, px + pw / 2, py + ph - 16, { type: id, side: 'player' });
    }
    ctx.restore();
    // rarity-coloured frame around the portrait
    roundRectPath(ctx, px, py, pw, ph, 6);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = CONFIG.RARITY_COLORS[t.rarity];
    ctx.stroke();
    const tx = r.x + 92;
    // name auto-fits: long names (VOIDSTRIKE LANCE) step down a size so they
    // never collide with the slot badge
    let nameSize = 12;
    ctx.font = '700 ' + nameSize + 'px Cinzel, Arial, sans-serif';
    if (ctx.measureText(t.name).width > r.w - 104) nameSize = 10;
    drawLabel(ctx, t.name, tx, r.y + 24, nameSize, CONFIG.COLORS.text, 'left', 800);
    drawLabel(ctx, t.rarity.toUpperCase() + '  LVL ' + rec.level, tx, r.y + 43, 10,
      CONFIG.RARITY_COLORS[t.rarity]);
    const pst = unitStats(id, rec.level);
    // stats split across two lines - one line overflowed the card edge
    drawLabel(ctx, 'HP ' + pst.hp + '   ATK ' + pst.atk, tx, r.y + 62, 10,
      CONFIG.COLORS.textDim);
    drawLabel(ctx, 'MOV ' + t.move + '   RNG ' + t.range, tx, r.y + 78, 10,
      CONFIG.COLORS.textDim);
    drawLabel(ctx, t.ability ? t.ability.name : '-', tx, r.y + 100, 10, CONFIG.COLORS.cyan);
    if (sel) {
      ctx.beginPath();
      ctx.arc(r.x + r.w - 18, r.y + r.h - 18, 13, 0, Math.PI * 2);
      ctx.fillStyle = CONFIG.COLORS.greenDark;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = CONFIG.COLORS.gold;
      ctx.stroke();
      drawLabel(ctx, String(slot + 1), r.x + r.w - 18, r.y + r.h - 18, 13, '#eaffea',
        'center', 800);
    }
  });

  const ready = pre.squad.length === 3;
  const energized = energyNow() >= CONFIG.ENERGY_COST;
  const go = ready && energized;
  drawButton(ctx, 24, 880, 140, 50, 'BACK', 16);
  ctx.globalAlpha = go ? 1 : 0.5;
  drawButton(ctx, 200, 880, 316, 50, 'START BATTLE  -' + CONFIG.ENERGY_COST + ' E', 17);
  ctx.globalAlpha = 1;
  if (!ready) {
    drawLabel(ctx, 'pick ' + (3 - pre.squad.length) + ' more', 358, 866, 12,
      CONFIG.COLORS.textDim, 'center');
  } else if (!energized) {
    drawLabel(ctx, 'low energy - regenerates over time', 358, 866, 12,
      CONFIG.COLORS.textDim, 'center');
  }
}

function prebattlePointer(x, y) {
  const pre = Game.pre;
  TIERS.forEach(function (t, i) {
    const bx = PRE_TIER.x0 + i * (PRE_TIER.w + PRE_TIER.gap);
    if (inRect(x, y, bx, PRE_TIER.y, PRE_TIER.w, PRE_TIER.h)) {
      pre.tier = t.id;
      SFX.click();
    }
  });
  Game.save.owned.forEach(function (id, i) {
    const r = preCardRect(i);
    if (inRect(x, y, r.x, r.y, r.w, r.h)) {
      const slot = pre.squad.indexOf(id);
      if (slot >= 0) pre.squad.splice(slot, 1);
      else if (pre.squad.length < 3) pre.squad.push(id);
      SFX.click();
    }
  });
  if (inRect(x, y, 24, 880, 140, 50)) { SFX.click(); Game.goto('campaign'); }
  if (pre.squad.length === 3 && energyNow() >= CONFIG.ENERGY_COST &&
      inRect(x, y, 200, 880, 316, 50)) {
    SFX.click();
    if (pre.arena) Game.startMission(-1, pre.tier, pre.squad);
    else Game.startMission(pre.mission, pre.tier, pre.squad);
  }
}

// --- roster (compact grid of every owned unit) ---------------------------------

const ROSTER = { ch: 196, top: 168, gx: 12, gy: 12 };

function rosterRects() {
  return Game.save.owned.map(function (id, i) {
    const col = i % 2, row = (i / 2) | 0;
    return {
      x: 24 + col * (240 + ROSTER.gx),
      y: ROSTER.top + row * (ROSTER.ch + ROSTER.gy),
      w: 240, h: ROSTER.ch
    };
  });
}

function rosterMax() {
  const rows = Math.ceil(Game.save.owned.length / 2);
  return Math.max(0, ROSTER.top + rows * (ROSTER.ch + ROSTER.gy) + 20 - 866);
}

function drawRoster(ctx) {
  drawBackdrop(ctx);
  drawChip(ctx, 14, 16, 130, 38, String(Game.save.skulls), CONFIG.COLORS.gold);
  drawChip(ctx, 156, 16, 130, 38, String(Game.save.crystals), CONFIG.COLORS.cyan);
  const emb = Assets.imgs['emblem_skull'];
  if (emb) {
    const s = Math.min(56 / emb.width, 56 / emb.height);
    ctx.drawImage(emb, 380 - emb.width * s / 2, 8, emb.width * s, emb.height * s);
  }
  drawLabel(ctx, 'CHARACTERS', 270, 112, 30, CONFIG.COLORS.gold, 'center', 800);
  drawLabel(ctx, 'the company you own', 270, 140, 13, CONFIG.COLORS.textDim, 'center');
  drawDivider(ctx, 270, 156, 320);

  const rects = rosterRects();
  rects.forEach(function (r0, i) {
    const r = { x: r0.x, y: r0.y - Game.cam, w: r0.w, h: r0.h };
    if (r.y + r.h < 96 || r.y > 872) return;
    const id = Game.save.owned[i];
    const t = UNIT_TYPES[id];
    const rec = Game.save.roster[id] || { level: 1, xp: 0 };
    const k = easeOutCubic(clamp01((Game.screenT - 0.05 - i * 0.06) / 0.4));
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(0, (1 - k) * 40);
    drawPanel(ctx, r.x, r.y, r.w, r.h, { gold: true });
    const spr = Assets.sprite(t.sprite);
    const px = r.x + 10, py = r.y + 10, pw = 84, ph = 110;
    roundRectPath(ctx, px, py, pw, ph, 6);
    ctx.fillStyle = 'rgba(6,14,28,0.9)';
    ctx.fill();
    ctx.save();
    roundRectPath(ctx, px, py, pw, ph, 6);
    ctx.clip();
    if (spr) {
      const scale = Math.max(pw / spr.width, ph / spr.height) * 1.1;
      ctx.drawImage(spr, px + (pw - spr.width * scale) / 2,
        py + ph - spr.height * scale, spr.width * scale, spr.height * scale);
    } else {
      drawChibiFallback(ctx, px + pw / 2, py + ph - 16, { type: id, side: 'player' });
    }
    ctx.restore();
    // rarity-coloured frame around the portrait
    roundRectPath(ctx, px, py, pw, ph, 6);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = CONFIG.RARITY_COLORS[t.rarity];
    ctx.stroke();
    ctx.save();
    // rarity ribbon anchored over the portrait's top-right corner - the
    // 240px cards leave no clear space beside the text column
    ctx.translate(r.x + 64, r.y + 14);
    ctx.rotate(0.45);
    ctx.globalAlpha = k * 0.9;
    roundRectPath(ctx, -48, -10, 96, 20, 4);
    ctx.fillStyle = CONFIG.RARITY_COLORS[t.rarity];
    ctx.fill();
    drawLabel(ctx, t.rarity.toUpperCase(), 0, 0, 9, '#08101f', 'center', 800);
    ctx.restore();
    // level badge sits on the portrait's bottom-left corner so it never
    // covers the LV UP button below
    drawCircleButton(ctx, r.x + 20, r.y + 112, 17, { label: String(rec.level), size: 13 });
    const tx = r.x + 104;
    // name auto-fits the narrow text column
    let rNameSize = 12;
    ctx.font = '700 ' + rNameSize + 'px Cinzel, Arial, sans-serif';
    if (ctx.measureText(t.name).width > 118) rNameSize = 10;
    drawLabel(ctx, t.name, tx, r.y + 32, rNameSize, CONFIG.COLORS.text, 'left', 800);
    if (t.title) drawLabel(ctx, t.title, tx, r.y + 50, 10, CONFIG.COLORS.textDim, 'left');
    const xpBase = 60 * rec.level;
    const frac = Math.min(1, rec.xp / xpBase);
    drawHPBar(ctx, tx, r.y + 58, 112, 9, frac, CONFIG.COLORS.cyan);
    drawLabel(ctx, rec.xp + ' / ' + xpBase + ' XP', tx + 56, r.y + 78, 10,
      CONFIG.COLORS.textDim, 'center');
    const st = unitStats(id, rec.level);
    drawLabel(ctx, 'ATK ' + st.atk + '   MOV ' + t.move, tx, r.y + 96, 10,
      CONFIG.COLORS.textDim);
    drawLabel(ctx, 'RNG ' + t.range + '   ARM ' + t.armor, tx, r.y + 110, 10,
      CONFIG.COLORS.textDim);
    // promotion rank stars + shard count (shards right-aligned so the
    // pair fits the card edge)
    const rk = rankOf(id);
    drawStars(ctx, tx, r.y + 126, rk);
    drawLabel(ctx, (Game.save.shards[id] || 0) + ' shards', r.x + 224, r.y + 126, 9,
      CONFIG.COLORS.cyan, 'right');
    // LEVEL UP (skulls) + PROMOTE (shards)
    const canUp = Game.save.skulls >= CONFIG.UPGRADE_COST;
    const canPromo = (Game.save.shards[id] || 0) >= PROMO_SHARDS && rk < MAX_STARS;
    ctx.globalAlpha = k * (canUp ? 1 : 0.5);
    roundRectPath(ctx, r.x + 10, r.y + ph + 26, 105, 40, 6);
    ctx.fillStyle = canUp ? '#1c6e30' : 'rgba(30,50,70,0.7)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = canUp ? '#57d364' : '#3a4c60';
    ctx.stroke();
    drawLabel(ctx, 'LV UP -' + CONFIG.UPGRADE_COST, r.x + 62, r.y + ph + 46, 10,
      canUp ? '#eaffea' : '#7a8899', 'center', 800);
    ctx.globalAlpha = k * (canPromo ? 1 : 0.5);
    roundRectPath(ctx, r.x + 125, r.y + ph + 26, 105, 40, 6);
    ctx.fillStyle = canPromo ? '#5a3a8a' : 'rgba(30,50,70,0.7)';
    ctx.fill();
    ctx.strokeStyle = canPromo ? '#b06ae0' : '#3a4c60';
    ctx.stroke();
    drawLabel(ctx, rk >= MAX_STARS ? 'MAX STAR' : 'PROMOTE ' + PROMO_SHARDS,
      r.x + 177, r.y + ph + 46, 11, canPromo ? '#f2e6ff' : '#7a8899', 'center', 800);
    ctx.globalAlpha = k;
    ctx.restore();
  });

  // fade the scrolling list into the fixed back button
  const fade = ctx.createLinearGradient(0, 800, 0, 862);
  fade.addColorStop(0, 'rgba(5,12,24,0)');
  fade.addColorStop(1, 'rgba(5,12,24,0.94)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 800, CONFIG.WIDTH, 62);

  const bk = easeOutCubic(clamp01((Game.screenT - 0.4) / 0.4));
  if (bk > 0) {
    ctx.save();
    ctx.globalAlpha = bk;
    drawButton(ctx, 24, 880, 516, 56, 'BACK TO CAMPAIGN', 20);
    ctx.restore();
  }
}

function rosterPointer(x, y) {
  const rects = rosterRects();
  for (let i = 0; i < rects.length; i++) {
    const r0 = rects[i];
    const r = { x: r0.x, y: r0.y - Game.cam, w: r0.w, h: r0.h };
    const id = Game.save.owned[i];
    if (inRect(x, y, r.x + 10, r.y + 136, 105, 40)) {
      if (Game.save.skulls >= CONFIG.UPGRADE_COST) {
        Game.save.skulls -= CONFIG.UPGRADE_COST;
        const rec = Game.save.roster[id] || { level: 1, xp: 0 };
        rec.level++;
        SFX.heal();
        saveGame();
      } else SFX.thud();
      return;
    }
    if (inRect(x, y, r.x + 125, r.y + 136, 105, 40)) {
      if (promoteUnit(id)) { FX.motes(270, 400, 24); return; }
      SFX.thud();
      return;
    }
  }
  if (inRect(x, y, 24, 880, 516, 56)) { SFX.click(); Game.goto('campaign'); }
}

// --- help screen ----------------------------------------------------------------

const HELP_LINES = [
  ['CONTROLS', true],
  ['Tap a mission card, then muster 3 warriors and pick a difficulty.'],
  ['In battle:'],
  ['Tap your unit to select. Blue hexes = move.'],
  ['Red hexes = attack. Tap the unit again to undo a move'],
  ['that has not attacked, or to hold position.'],
  ['USE button fires the unit ability (see cooldown ring).'],
  ['THREAT (top left) shows every tile enemies can reach.'],
  ['END TURN passes to the enemy.'],
  ['TACTICS', true],
  ['Grass and ruins give COVER armour; rock and water block LOS.'],
  ['Ranged units cannot shoot past blockers.'],
  ['Lava tiles set units on BURN.'],
  ['Attacking from opposite an enemy flank gives +20%.'],
  ['Crits hit for +50%.'],
  ['Overwatch units (Dread, Storm) shoot enemies that move'],
  ['into their range during the enemy turn.'],
  ['M toggles all audio.'],
  ['OBJECTIVES', true],
  ['SLAY ALL - defeat every enemy.'],
  ['HOLD N TURNS - survive N rounds.'],
  ['CONTROL NODES - park warriors on the purple nodes.'],
  ['ASSASSINATE - kill the boss, adds may live.'],
  ['PROGRESSION', true],
  ['Clearing a battle unlocks the next one.'],
  ['Each mission replays at RECRUIT / VETERAN / CRUSADE'],
  ['for bigger rewards - stars track your best clear.'],
  ['Victory grants squad XP, skulls and crystals.'],
  ['Some missions unlock new warriors for your muster screen.']
];

function drawHelp(ctx) {
  drawBackdrop(ctx);
  drawPanel(ctx, 24, 40, 492, 800, { gold: true });
  drawRibbon(ctx, 130, 20, 280, 44, 'HOW TO PLAY', 22);
  drawDivider(ctx, 270, 84, 360);
  // content sits between the panel's top and bottom ornaments; headers
  // get a little extra breathing room
  let y = 176;
  let first = true;
  for (const line of HELP_LINES) {
    if (line[1]) {
      if (!first) y += 6;
      first = false;
      drawLabel(ctx, line[0], 54, y, 14, CONFIG.COLORS.gold, 'left', 800);
      y += 18;
    } else {
      drawLabel(ctx, line[0], 54, y, 11, CONFIG.COLORS.text, 'left');
      y += 14.5;
    }
  }
  drawButton(ctx, 150, 862, 240, 50, 'BACK', 18);
}

function helpPointer(x, y) {
  if (inRect(x, y, 150, 862, 240, 50)) { SFX.click(); Game.goto('campaign'); }
}