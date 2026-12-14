// ---------------------------------------------------------------------------
// Meta systems (Phase 2): effective stats, gear, shards/promotion, energy,
// the FORGE shop screen, SETTINGS, story interludes and tutorial hints.
// ---------------------------------------------------------------------------

// --- effective stats: level scale x promotion rank + gear ---------------------

function rankOf(typeId) { return (Game.save.ranks || {})[typeId] || 0; }

function gearBonus(typeId, key) {
  const g = (Game.save.gear || {})[typeId] || {};
  let v = 0;
  for (const slot in g) {
    const item = GEAR[g[slot]];
    if (item && item[key]) v += item[key];
  }
  return v;
}

function unitStats(typeId, level) {
  const mult = 1 + 0.1 * rankOf(typeId);
  return {
    hp: Math.round(statAt(typeId, level, 'hp') * mult) + gearBonus(typeId, 'hp'),
    atk: Math.round(statAt(typeId, level, 'atk') * mult) + gearBonus(typeId, 'atk')
  };
}

// --- energy ---------------------------------------------------------------------

function energyNow() {
  const now = Date.now();
  const gained = Math.floor((now - Game.save.energyAt) / CONFIG.ENERGY_REGEN_MS);
  if (gained > 0) {
    Game.save.energy = Math.min(CONFIG.ENERGY_MAX, Game.save.energy + gained);
    Game.save.energyAt += gained * CONFIG.ENERGY_REGEN_MS;
    saveGame();
  }
  return Game.save.energy;
}

function spendEnergy(n) {
  Game.save.energy = Math.max(0, Game.save.energy - n);
  Game.save.energyAt = Date.now();
  saveGame();
}

// --- shards & promotion -----------------------------------------------------------

function randomOwnedShardUnit() {
  const pool = Game.save.owned.filter(id => rankOf(id) < MAX_STARS);
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

function addShards(n) {
  const id = randomOwnedShardUnit();
  if (!id) return null;
  Game.save.shards[id] = (Game.save.shards[id] || 0) + n;
  saveGame();
  return id;
}

function promoteUnit(typeId) {
  const have = Game.save.shards[typeId] || 0;
  if (have < PROMO_SHARDS || rankOf(typeId) >= MAX_STARS) return false;
  Game.save.shards[typeId] = have - PROMO_SHARDS;
  Game.save.ranks[typeId] = rankOf(typeId) + 1;
  SFX.win();
  saveGame();
  return true;
}

// --- gear equip --------------------------------------------------------------------

function equipGear(invIndex, typeId) {
  const id = Game.save.inventory[invIndex];
  if (!id) return;
  const g = GEAR[id];
  const owned = Game.save.gear[typeId] || {};
  const prev = owned[g.slot];
  owned[g.slot] = id;
  Game.save.gear[typeId] = owned;
  Game.save.inventory.splice(invIndex, 1);
  if (prev) Game.save.inventory.push(prev);
  Game.forge.sel = -1;
  SFX.ability();
  saveGame();
}

// --- text wrapping -------------------------------------------------------------------

function drawWrapped(ctx, text, x, y, maxW, lh, size, color, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px Cinzel, "Arial Narrow", Arial, sans-serif';
  const words = text.split(' ');
  let line = '';
  const lines = [];
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; }
    else line = t;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => drawLabel(ctx, l, x, y + i * lh, size, color, 'left', weight || 600));
  return lines.length;
}

// --- tutorial hint (first mission only) ------------------------------------------------------

function tutorialHint() {
  if (Game.save.tutorialDone || !B || B.missionIndex !== 0 || B.result) return null;
  const pUnits = B.units.filter(u => u.side === 'player');
  const acted = pUnits.some(u => u.moved || u.attacked);
  if (!B.sel) return 'TAP YOUR WARRIOR TO SELECT IT';
  if (!acted) return 'TAP A BLUE HEX TO ADVANCE';
  if (!pUnits.some(u => u.attacked)) return 'TAP A RED-HIT ENEMY TO STRIKE';
  return 'ABILITIES: THE USE BUTTON. THEN: END TURN';
}

// --- FORGE screen: crates + inventory + equip ---------------------------------------

const FORGE = { crateH: 190, rowH: 56 };

const CRATE_LOOT = {
  supply: ['carapace', 'stimms', 'blade'],
  arsenal: ['blade', 'auramantle', 'plasma', 'warpidol']
};

function crateRect(i) {
  return { x: 24 + i * 258, y: 120, w: 240, h: FORGE.crateH };
}
function invRect(i) {
  return { x: 24, y: 400 + i * (FORGE.rowH + 8), w: 492, h: FORGE.rowH };
}

function buyCrate(ci) {
  const c = CRATES[ci];
  if (Game.save[c.cur] < c.cost) { SFX.thud(); return; }
  Game.save[c.cur] -= c.cost;
  const loot = CRATE_LOOT[c.id];
  const item = loot[Math.floor(Math.random() * loot.length)];
  Game.save.inventory.push(item);
  const shardUnit = addShards(2);
  Game.forge = { phase: 'open', crate: ci, item: item, shardUnit: shardUnit, t: 0, sel: -1 };
  SFX.win();
  saveGame();
}

function drawForge(ctx) {
  const f = Game.forge;
  drawBackdrop(ctx);
  drawChip(ctx, 14, 16, 130, 38, String(Game.save.skulls), CONFIG.COLORS.gold);
  drawChip(ctx, 156, 16, 130, 38, String(Game.save.crystals), CONFIG.COLORS.cyan);
  const e = energyNow();
  drawChip(ctx, 298, 16, 130, 38, e + ' / ' + CONFIG.ENERGY_MAX, CONFIG.COLORS.green);

  drawRibbon(ctx, 110, 66, 320, 42, 'FORGE & REQUISITION', 20);

  // crate cards
  CRATES.forEach(function (c, i) {
    const r = crateRect(i);
    const afford = Game.save[c.cur] >= c.cost;
    drawPanel(ctx, r.x, r.y, r.w, r.h, { gold: afford });
    const img = Assets.imgs[c.img];
    const px = r.x + r.w / 2, py = r.y + 66;
    if (img) {
      const s = Math.min(110 / img.width, 100 / img.height);
      ctx.drawImage(img, px - img.width * s / 2, py - img.height * s / 2, img.width * s, img.height * s);
    } else {
      roundRectPath(ctx, px - 44, py - 36, 88, 72, 6);
      ctx.fillStyle = '#6a4a1f';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = CONFIG.COLORS.gold;
      ctx.stroke();
    }
    drawLabel(ctx, c.name, px, r.y + 132, 16, CONFIG.COLORS.text, 'center', 800);
    drawLabel(ctx, 'gear + 2 shards', px, r.y + 152, 11, CONFIG.COLORS.textDim, 'center');
    ctx.globalAlpha = afford ? 1 : 0.5;
    drawButton(ctx, r.x + 20, r.y + r.h - 38, r.w - 40, 32,
      (c.cur === 'skulls' ? '-' + c.cost + ' SKULLS' : '-' + c.cost + ' CRYSTALS'), 13);
    ctx.globalAlpha = 1;
  });

  // daily free supply crate
  const today = new Date().toISOString().slice(0, 10);
  const dailyReady = Game.save.dailyDate !== today;
  if (dailyReady) {
    const pulse = 0.7 + 0.3 * Math.sin(performance.now() / 300);
    ctx.globalAlpha = pulse;
    drawButton(ctx, 120, 322, 300, 44, 'DAILY SUPPLY - CLAIM', 15);
    ctx.globalAlpha = 1;
  } else {
    drawLabel(ctx, 'daily supply claimed - come back tomorrow', 270, 344, 12,
      CONFIG.COLORS.textDim, 'center');
  }

  // inventory
  drawLabel(ctx, 'REQUISITION STORE  (' + Game.save.inventory.length + ')', 270, 380, 15,
    CONFIG.COLORS.gold, 'center', 800);
  const inv = Game.save.inventory;
  if (!inv.length) {
    drawLabel(ctx, 'open crates to requisition gear', 270, 440, 14,
      CONFIG.COLORS.textDim, 'center');
  }
  inv.forEach(function (id, i) {
    const r = invRect(i);
    if (r.y + r.h > 866) return;
    const g = GEAR[id];
    const sel = f.sel === i;
    drawPanel(ctx, r.x, r.y, r.w, r.h, { gold: sel });
    const icon = Assets.imgs['icon_' + g.slot];
    if (icon) {
      const s = Math.min(40 / icon.width, 40 / icon.height);
      ctx.drawImage(icon, r.x + 8, r.y + r.h / 2 - 20 * s, icon.width * s, icon.height * s);
    }
    drawLabel(ctx, g.name, r.x + 56, r.y + 20, 14, CONFIG.RARITY_COLORS[g.rarity]);
    const bits = [];
    if (g.atk) bits.push('+' + g.atk + ' ATK');
    if (g.armor) bits.push('+' + g.armor + ' ARM');
    if (g.hp) bits.push('+' + g.hp + ' HP');
    drawLabel(ctx, g.slot.toUpperCase() + '  ' + bits.join(' '), r.x + 56, r.y + 40, 11,
      CONFIG.COLORS.textDim);
    drawLabel(ctx, sel ? 'PICK A UNIT' : 'EQUIP >', r.x + r.w - 20, r.y + r.h / 2, 12,
      sel ? CONFIG.COLORS.green : CONFIG.COLORS.gold, 'right', 800);
  });

  // equip target chips
  if (f.sel >= 0 && inv[f.sel]) {
    const y = 740;
    drawLabel(ctx, 'EQUIP TO:', 270, y - 16, 14, CONFIG.COLORS.green, 'center', 800);
    Game.save.owned.forEach(function (id, i) {
      const x = 24 + (i % 4) * 126;
      const yy = y + Math.floor(i / 4) * 56;
      drawPanel(ctx, x, yy, 118, 48, { gold: true });
      const t = UNIT_TYPES[id];
      drawLabel(ctx, t.name.split(' ')[0], x + 59, yy + 16, 11, CONFIG.COLORS.text, 'center', 800);
      const g = GEAR[inv[f.sel]];
      drawLabel(ctx, g.slot.toUpperCase(), x + 59, yy + 34, 10, CONFIG.COLORS.textDim, 'center');
    });
  }

  // crate opening animation overlay
  if (f.phase === 'open') {
    const k = f.t;
    ctx.fillStyle = 'rgba(4,8,16,0.8)';
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    const cx = 270, cy = 380;
    if (k < 0.8) {
      const wob = Math.sin(k * 30) * 6 * k;
      const scale = 1 + k * 0.4;
      const img = Assets.imgs[CRATES[f.crate].img];
      if (img) {
        const s = Math.min(180 / img.width, 160 / img.height) * scale;
        ctx.drawImage(img, cx - img.width * s / 2 + wob, cy - img.height * s / 2,
          img.width * s, img.height * s);
      }
      FX.ember(cx + (Math.random() - 0.5) * 60, cy + 50);
    } else {
      const rk = easeOutBack(clamp01((k - 0.8) / 0.5));
      const g = GEAR[f.item];
      const icon = Assets.imgs['icon_' + g.slot];
      drawPanel(ctx, 110, 240, 320, 330, { gold: true });
      drawLabel(ctx, 'REQUISITIONED!', 270, 282, 22, CONFIG.COLORS.gold, 'center', 800);
      if (icon) {
        const s = Math.min(140 / icon.width, 140 / icon.height) * rk;
        ctx.drawImage(icon, 270 - icon.width * s / 2, 380 - icon.height * s / 2,
          icon.width * s, icon.height * s);
      } else {
        ctx.beginPath();
        ctx.arc(270, 380, 60 * rk, 0, Math.PI * 2);
        ctx.fillStyle = CONFIG.COLORS.panelLight;
        ctx.fill();
      }
      ctx.globalAlpha = rk;
      drawLabel(ctx, g.name, 270, 480, 20, CONFIG.RARITY_COLORS[g.rarity], 'center', 800);
      const bits = [];
      if (g.atk) bits.push('+' + g.atk + ' ATK');
      if (g.armor) bits.push('+' + g.armor + ' ARMOR');
      if (g.hp) bits.push('+' + g.hp + ' HP');
      drawLabel(ctx, bits.join('   '), 270, 508, 14, CONFIG.COLORS.text, 'center');
      if (f.shardUnit) {
        drawLabel(ctx, '+2 SHARDS for ' + UNIT_TYPES[f.shardUnit].name, 270, 534, 13,
          CONFIG.COLORS.cyan, 'center');
      }
      ctx.globalAlpha = 1;
      if (k > 1.2) drawLabel(ctx, 'TAP TO CONTINUE', 270, 600, 14, CONFIG.COLORS.textDim, 'center', 800);
    }
  }

  drawButton(ctx, 24, 880, 236, 56, 'BACK', 18);
}

function claimDaily() {
  const loot = CRATE_LOOT.supply;
  const item = loot[Math.floor(Math.random() * loot.length)];
  Game.save.inventory.push(item);
  const shardUnit = addShards(2);
  Game.save.dailyDate = new Date().toISOString().slice(0, 10);
  Game.forge = { phase: 'open', crate: 0, item: item, shardUnit: shardUnit, t: 0, sel: -1 };
  SFX.win();
  saveGame();
}

function forgePointer(x, y) {
  const f = Game.forge;
  if (f.phase === 'open' && f.t > 1.2) {
    f.phase = 'idle';
    SFX.click();
    return;
  }
  if (Game.save.dailyDate !== new Date().toISOString().slice(0, 10) &&
      inRect(x, y, 120, 322, 300, 44)) {
    claimDaily();
    return;
  }
  CRATES.forEach(function (c, i) {
    const r = crateRect(i);
    if (inRect(x, y, r.x + 20, r.y + r.h - 38, r.w - 40, 32)) buyCrate(i);
  });
  if (f.sel >= 0 && Game.save.inventory[f.sel]) {
    Game.save.owned.forEach(function (id, i) {
      const bx = 24 + (i % 4) * 126;
      const by = 740 + Math.floor(i / 4) * 56;
      if (inRect(x, y, bx, by, 118, 48)) equipGear(f.sel, id);
    });
    return;
  }
  Game.save.inventory.forEach(function (id, i) {
    const r = invRect(i);
    if (inRect(x, y, r.x, r.y, r.w, r.h)) { f.sel = i; SFX.click(); }
  });
  if (inRect(x, y, 24, 880, 236, 56)) { SFX.click(); Game.goto('campaign'); }
}

// --- settings screen ------------------------------------------------------------------

const SETTINGS_ROWS = [
  { key: 'musicVol', label: 'MUSIC VOLUME' },
  { key: 'sfxVol', label: 'SFX VOLUME' }
];

function volLabel(v) { return ['OFF', 'LOW', 'MED', 'FULL'][Math.round(v * 3)]; }

function drawSettings(ctx) {
  drawBackdrop(ctx);
  drawRibbon(ctx, 130, 40, 280, 44, 'SETTINGS', 22);
  drawDivider(ctx, 270, 116, 320);
  SETTINGS_ROWS.forEach(function (row, i) {
    const y = 160 + i * 96;
    drawPanel(ctx, 24, y, 492, 80, { gold: true });
    drawLabel(ctx, row.label, 48, y + 28, 16, CONFIG.COLORS.text);
    drawButton(ctx, 330, y + 16, 160, 44, volLabel(Game.save.settings[row.key]), 15);
  });
  const y2 = 380;
  drawPanel(ctx, 24, y2, 492, 80, { gold: true });
  drawLabel(ctx, 'RESET CAMPAIGN', 48, y2 + 28, 16, CONFIG.COLORS.text);
  drawButton(ctx, 330, y2 + 16, 160, 44, Game.resetArm ? 'SURE?' : 'RESET', 15);
  drawLabel(ctx, 'M toggles all audio. Progress saves automatically.', 270, 520, 13,
    CONFIG.COLORS.textDim, 'center');
  drawButton(ctx, 24, 880, 516, 56, 'BACK', 18);
}

function settingsPointer(x, y) {
  SETTINGS_ROWS.forEach(function (row, i) {
    const by = 160 + i * 96 + 16;
    if (inRect(x, y, 330, by, 160, 44)) {
      const cur = Math.round(Game.save.settings[row.key] * 3);
      Game.save.settings[row.key] = ((cur + 1) % 4) / 3;
      applyVolumes();
      SFX.click();
      saveGame();
    }
  });
  if (inRect(x, y, 330, 380 + 16, 160, 44)) {
    if (!Game.resetArm) { Game.resetArm = true; SFX.thud(); return; }
    Game.resetArm = false;
    localStorage.removeItem(CONFIG.SAVE_KEY);
    loadGame();
    applyVolumes();
    SFX.win();
  }
  if (inRect(x, y, 24, 880, 516, 56)) { SFX.click(); Game.goto('campaign'); }
}

function applyVolumes() {
  const s = Game.save ? Game.save.settings : { sfxVol: 1, musicVol: 1 };
  if (SFX.master) SFX.master.gain.value = CONFIG.AUDIO.MASTER * (s.sfxVol != null ? s.sfxVol : 1);
  Music.setVolume(0.45 * (s.musicVol != null ? s.musicVol : 1));
}

// --- story interlude ----------------------------------------------------------------------

function drawStory(ctx) {
  const st = Game.story;
  drawBackdrop(ctx);
  drawGodRays(ctx);
  ctx.fillStyle = 'rgba(4,8,16,0.55)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  drawPanel(ctx, 40, 180, 460, 560, { gold: true });
  const spr = Assets.sprite(st.sprite);
  if (spr) {
    const s = Math.min(200 / spr.width, 200 / spr.height);
    ctx.drawImage(spr, 270 - spr.width * s / 2, 210, spr.width * s, spr.height * s);
  } else {
    const emb = Assets.imgs['emblem_skull'];
    if (emb) {
      const s = Math.min(120 / emb.width, 120 / emb.height);
      ctx.drawImage(emb, 270 - emb.width * s / 2, 250, emb.width * s, emb.height * s);
    }
  }
  drawRibbon(ctx, 110, 440, 320, 44, st.who, 18);
  let y = 520;
  for (const line of st.lines) y += drawWrapped(ctx, line, 80, y, 380, 26, 16,
    CONFIG.COLORS.text, 600) * 26 + 20;
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 300);
  ctx.globalAlpha = pulse;
  drawLabel(ctx, 'TAP TO CONTINUE', 270, 690, 15, CONFIG.COLORS.gold, 'center', 800);
  ctx.globalAlpha = 1;
}

function storyPointer() {
  SFX.click();
  Game.goto(Game.story.next || 'campaign');
}

// --- Gauntlet arena: seeded rivals, same foes all day -------------------------------

function arenaDay() { return Math.floor(Date.now() / 86400000); }

function makeArenaMission() {
  const rating = Game.save.arenaRating || 0;
  const seed = 9000 + arenaDay() * 31 + Math.floor(rating / 25);
  const rng = mulberry32(seed);
  const pool = ['ork', 'chaos'];
  const bosses = ['tyrant', 'warlord', 'gorgon'];
  const base = MISSIONS[Math.floor(rng() * (MISSIONS.length - 1))];
  const enemyLevel = Math.max(1, Math.min(6, 1 + Math.floor(rating / 60)));
  const count = 3 + (rng() < 0.4 ? 1 : 0);
  const spots = [[1, 0], [5, 0], [3, 1], [2, 2], [4, 2]];
  const enemies = [];
  for (let i = 0; i < count; i++) {
    const s = spots[i];
    let t;
    if (rating >= 150 && i === 0) t = bosses[Math.floor(rng() * bosses.length)];
    else t = pool[Math.floor(rng() * pool.length)];
    enemies.push({ t: t, c: s[0], r: s[1] });
  }
  return {
    id: 'arena', name: 'GAUNTLET',
    sub: 'Rival company - the same foes for all of today',
    banner: base.banner, objective: { type: 'slay' },
    tiles: base.tiles, enemies: enemies, enemyLevel: enemyLevel,
    rewards: { skulls: 160, crystals: 60, xp: 30 }
  };
}

const ARENA_RANKS = [
  [0, 'IRON'], [60, 'BRONZE'], [150, 'SILVER'], [300, 'GOLD'],
  [500, 'PLATINUM'], [800, 'BASELORD']
];

function arenaRankName() {
  const r = Game.save.arenaRating || 0;
  let name = 'IRON';
  for (const [thr, n] of ARENA_RANKS) if (r >= thr) name = n;
  return name;
}