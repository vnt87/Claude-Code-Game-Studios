// ---------------------------------------------------------------------------
// Battle: state creation, turns, combat (crits / flanking / overwatch),
// statuses, terrain effects, objectives, enemy AI, drawing.
// ---------------------------------------------------------------------------

let B = null;

const BTN_END = { x: 468, y: 878, r: 44 };
const BTN_BACK = { x: 72, y: 878, r: 38 };
const BTN_THREAT = { x: 64, y: 84, r: 26 };
const ABIL = { x: 462, y: 739, r: 34 };

const BIOME_BG = {
  banner_ork: 'bg_forest', banner_tyrant: 'bg_forest',
  banner_chaos: 'bg_wasteland', banner_canyon: 'bg_canyon',
  banner_hive: 'bg_hive'
};

function startBattle(missionIndex, tierId, squadIds) {
  const m = missionIndex >= 0 ? MISSIONS[missionIndex] : Game.arenaMission;
  const tier = tierById(tierId || 'veteran');
  B = {
    mission: m, missionIndex: missionIndex, tier: tier,
    bg: BIOME_BG[m.banner] || 'bg_forest',
    squad: squadIds || DEPLOY.map(d => d.t),
    tiles: m.tiles.map(row =>
      (row + '.......').slice(0, CONFIG.BOARD_COLS).split('')),
    units: [], nextId: 1,
    turn: 1, phase: 'player',
    sel: null, moveMap: null,
    tweens: [], floaters: [],
    deaths: [], shots: [], ambT: 0,
    shake: 0, msg: null, msgT: 0,
    rng: mulberry32(CONFIG.SEED + missionIndex * 777),
    aiList: [], aiIdx: 0, enemyDelay: 0,
    threat: false, threatTiles: null, dropMode: false,
    cam: { t: 1, dur: 1, x: 270, y: 430, zoom: 1 },
    result: null, resultT: 0, resultData: null
  };
  FX.reset();
  B.squad.forEach((t, i) => {
    const d = DEPLOY[i];
    const rec = Game.save.roster[t] || { level: 1, xp: 0 };
    spawnUnit(t, d.c, d.r, rec.level, 'player');
  });
  for (const e of m.enemies) {
    const u = spawnUnit(e.t, e.c, e.r, m.enemyLevel || 1, 'enemy');
    u.maxHp = Math.round(u.maxHp * tier.mult);
    u.hp = u.maxHp;
    u.atk = Math.round(u.atk * tier.mult);
  }
  B.units.forEach((u, i) => {
    u.anim = { phase: i * 1.3, squash: 0, lean: 0 };
    u.hpShow = u.hp / u.maxHp;
    u.spawn = { delay: 0.15 + i * 0.14, dur: 0.4, t: 0, landed: false };
  });
  computeThreat();
  autoSelectNext();
}

function spawnUnit(typeId, c, r, level, side) {
  const t = UNIT_TYPES[typeId];
  const st = unitStats(typeId, level);
  const maxHp = st.hp;
  const p = Hex.center(c, r);
  const u = {
    id: B.nextId++, type: typeId, side: side, level: level,
    c: c, r: r, px: p.x, py: p.y,
    maxHp: maxHp, hp: maxHp,
    atk: st.atk,
    armor: t.armor + gearBonus(typeId, 'armor'), move: t.move, range: t.range,
    statuses: [], deadeye: false, overwatchUsed: false,
    acted: false, moved: false, attacked: false,
    prevPos: null,
    cooldown: 0, alive: true, flash: 0
  };
  B.units.push(u);
  return u;
}

function unitAt(c, r) {
  return B.units.find(u => u.alive && u.c === c && u.r === r) || null;
}
function unitById(id) { return B.units.find(u => u.id === id) || null; }
function tileAt(c, r) { return B.tiles[r][c]; }
function tilePassable(c, r) { return !TERRAIN[tileAt(c, r)].block; }
function passableFor(u) {
  return function (c, r) {
    const other = unitAt(c, r);
    return tilePassable(c, r) && (!other || other === u);
  };
}
function enemiesInRange(u) {
  return B.units.filter(v => v.alive && v.side !== u.side &&
    Hex.dist(u.c, u.r, v.c, v.r) <= u.range);
}
function readyUnits(side) {
  return B.units.filter(u => u.alive && u.side === side && !u.acted);
}

// --- statuses / terrain modifiers --------------------------------------------

function statusOf(u, id) {
  return u.statuses.find(s => s.id === id) || null;
}
function statusPower(u, id) {
  const s = statusOf(u, id);
  return s ? s.power : 0;
}
function addStatus(u, id, turns, power) {
  const s = statusOf(u, id);
  if (s) { s.turns = Math.max(s.turns, turns); s.power = Math.max(s.power, power); }
  else u.statuses.push({ id: id, turns: turns, power: power });
}
function removeStatus(u, id) {
  const i = u.statuses.findIndex(s => s.id === id);
  if (i >= 0) u.statuses.splice(i, 1);
}
function coverArmor(u) {
  return (TERRAIN[tileAt(u.c, u.r)].cover || 0) + statusPower(u, 'cover');
}
function atkMult(u) {
  let mult = 1;
  const rally = statusPower(u, 'rally');
  const rend = statusPower(u, 'rend');
  if (rally) mult += rally / 100;
  if (rend) mult -= rend / 100;
  return Math.max(0.4, mult);
}
function losClear(a, b) {
  return Hex.line(a, b).every(p =>
    p.c >= 0 && p.c < CONFIG.BOARD_COLS && p.r >= 0 && p.r < CONFIG.BOARD_ROWS &&
    !TERRAIN[tileAt(p.c, p.r)].los);
}

// --- turn / selection plumbing -------------------------------------------------

function autoSelectNext() {
  const next = readyUnits('player')[0];
  if (next) selectUnit(next); else { B.sel = null; B.moveMap = null; }
}

function selectUnit(u) {
  B.sel = u;
  B.dropMode = false;
  B.moveMap = (u.moved || u.attacked) ? null
    : Hex.reachable({ c: u.c, r: u.r }, passableFor(u), u.move);
}

// Tiles every enemy could strike next turn (threat overlay).
function computeThreat() {
  B.threatTiles = new Set();
  for (const e of B.units) {
    if (!e.alive || e.side !== 'enemy') continue;
    const reach = e.move + e.range;
    const map = Hex.reachable({ c: e.c, r: e.r },
      function (c, r) { return tilePassable(c, r); }, e.move);
    map.forEach(function (node, k) {
      const p = Hex.unkey(k);
      for (let dr = -e.range; dr <= e.range; dr++) {
        for (let dc = -e.range; dc <= e.range; dc++) {
          if (Math.abs(dc + dr) > e.range) continue;
          const v = { c: p.c + dc, r: p.r + dr };
          if (v.c < 0 || v.c >= CONFIG.BOARD_COLS || v.r < 0 || v.r >= CONFIG.BOARD_ROWS) continue;
          if (Hex.dist(v.c, v.r, e.c, e.r) <= reach) B.threatTiles.add(Hex.key(v.c, v.r));
        }
      }
    });
  }
}

// --- animation plumbing ---------------------------------------------------------

function addTween(dur, onUpdate, onDone) {
  B.tweens.push({ t: 0, dur: dur, onUpdate: onUpdate, onDone: onDone });
}
function busy() { return B.tweens.length > 0; }
function easeOut(k) { return 1 - Math.pow(1 - k, 2); }

function addFloater(x, y, text, color) {
  B.floaters.push({ x: x, y: y, text: text, color: color, t: 0 });
}
function showMessage(text) { B.msg = text; B.msgT = 1.2; }

function moveUnit(u, destKey, map, onDone) {
  const path = Hex.pathTo(map, Hex.key(u.c, u.r), destKey);
  const pts = path.map(p => Hex.center(p.c, p.r));
  if (pts.length < 2) { if (onDone) onDone(); return; }
  u.prevPos = { c: u.c, r: u.r };
  const dur = CONFIG.MOVE_STEP_MS * (pts.length - 1);
  let lastStep = -1;
  addTween(dur, function (k) {
    const e = easeOut(k);
    const total = (pts.length - 1) * e;
    const i = Math.max(0, Math.min(pts.length - 2, Math.floor(total)));
    const f = total - i;
    const a = pts[i], b = pts[i + 1];
    u.px = a.x + (b.x - a.x) * f;
    u.py = a.y + (b.y - a.y) * f;
    const stepIdx = Math.floor(total);
    if (stepIdx !== lastStep) {
      lastStep = stepIdx;
      FX.dust(u.px, u.py + CONFIG.HEX_SIZE * 0.4, 3);
      SFX.step();
    }
  }, function () {
    const dest = path[path.length - 1];
    u.c = dest.c; u.r = dest.r;
    const p = Hex.center(u.c, u.r);
    u.px = p.x; u.py = p.y;
    u.moved = true;
    if (onDone) onDone();
  });
}

// --- combat resolver -------------------------------------------------------------

// Returns { dmg, crit, flank } for att hitting def at the given multiplier.
function rollHit(att, def, mult) {
  const variance = 0.9 + B.rng() * 0.2;
  const crit = att.deadeye || B.rng() < 0.1;
  let m = mult * atkMult(att) * variance;
  if (crit) m *= 1.5;
  // flanking: an ally standing opposite the attacker gets +20%
  const ax = att.px, ay = att.py, dx = def.px, dy = def.py;
  let flank = false;
  for (const ally of B.units) {
    if (ally.alive && ally.side === att.side && ally !== att) {
      const vx = ally.px - dx, vy = ally.py - dy;
      const wx = ax - dx, wy = ay - dy;
      const dot = vx * wx + vy * wy;
      const len = Math.hypot(vx, vy) * Math.hypot(wx, wy) || 1;
      if (dot / len < -0.35) { flank = true; break; }
    }
  }
  if (flank) m *= 1.2;
  const armor = def.armor + coverArmor(def);
  const dmg = Math.max(1, Math.round(att.atk * m - armor));
  return { dmg: dmg, crit: crit, flank: flank };
}

function killcam(x, y, zoom) {
  B.cam = { t: 0, dur: 0.34, x: x, y: y, zoom: zoom };
}

function attack(att, def, onDone, mult) {
  mult = mult || 1;
  const ax = att.px, ay = att.py;
  const d = Hex.center(def.c, def.r);
  const dx = d.x - ax, dy = d.y - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const ranged = att.range > 1;
  if (ranged) {
    SFX.plasma();
    B.shots.push({ x: ax, y: ay - 18, tx: d.x, ty: d.y - 18, t: 0,
      dur: CONFIG.ATTACK_LUNGE_MS / 1000,
      c: att.side === 'player' ? '#7fd4ff' : '#ff8a5e' });
  }
  // anticipation: draw back first, then lunge through the target
  addTween(CONFIG.ATTACK_LUNGE_MS, function (k) {
    const e = k < 0.35
      ? -easeOutCubic(k / 0.35) * 0.35            // pull back
      : easeOutCubic((k - 0.35) / 0.65) * 1.1;    // lunge past
    const off = e * 18;
    att.px = ax + ux * off;
    att.py = ay + uy * off;
    att.anim.lean = Math.sin(k * Math.PI) * 0.3 * (dx >= 0 ? 1 : -1);
  }, function () {
    att.px = ax; att.py = ay;
    att.anim.lean = 0;
    if (!ranged) {
      SFX.slash();
      FX.sparks((ax + d.x) / 2, (ay + d.y) / 2 - 14, 8, '#ffd75e');
    }
    hitUnit(att, def, mult);
    if (onDone) onDone();
  });
}

function hitUnit(att, def, mult) {
  const res = rollHit(att, def, mult);
  def.hp -= res.dmg;
  def.flash = 0.25;
  if (def.anim) def.anim.squash = 1;
  if (att.deadeye) { att.deadeye = false; removeStatus(att, 'deadeye'); }
  const boss = UNIT_TYPES[def.type].boss;
  B.shake = Math.max(B.shake, boss ? 9 : (res.crit ? 7 : 4));
  if (navigator.vibrate) navigator.vibrate(boss ? 40 : (res.crit ? 25 : 12));
  FX.hitStop = Math.max(FX.hitStop,
    boss ? CONFIG.FX.HIT_STOP_BOSS : (res.crit ? 0.07 : CONFIG.FX.HIT_STOP));
  FX.sparks(def.px, def.py - CONFIG.HEX_SIZE, res.crit ? 14 : 9,
    res.crit ? '#ffe08a' : (boss ? '#ff8a5e' : '#ffd75e'));
  addFloater(def.px, def.py - CONFIG.HEX_SIZE * 1.7,
    (res.crit ? 'CRIT -' : '-') + res.dmg, res.crit ? '#ffe08a' : '#ff6b5e');
  if (res.flank) addFloater(def.px + 20, def.py - CONFIG.HEX_SIZE * 1.2, 'FLANK', '#7fd4ff');
  SFX.hit();
  if (def.hp <= 0) {
    def.hp = 0; def.alive = false;
    B.deaths.push({ unit: def, t: 0, dir: def.px >= att.px ? 1 : -1 });
    FX.smoke(def.px, def.py - 10, 12);
    addFloater(def.px, def.py - CONFIG.HEX_SIZE * 2.2, 'SLAIN!', '#ffd75e');
    // kill-cam zoom pulse on the finishing blow
    killcam(def.px, def.py - CONFIG.HEX_SIZE * 0.6, boss ? 1.16 : 1.09);
    if (boss) { SFX.roar(); B.shake = 12; } else SFX.death();
    checkEnd();
  }
}

// --- objectives / battle end ----------------------------------------------------

function objectiveMet() {
  const o = B.mission.objective;
  if (o.type === 'hold') return B.turn > o.turns;
  if (o.type === 'zone') {
    let n = 0;
    for (const z of B.mission.zones) {
      const u = unitAt(z.c, z.r);
      if (u && u.side === 'player') n++;
    }
    return n >= o.count;
  }
  if (o.type === 'assassinate') {
    return !B.units.some(u => u.alive && u.side === 'enemy' && UNIT_TYPES[u.type].boss);
  }
  return !B.units.some(u => u.alive && u.side === 'enemy');   // slay
}

function objectiveLost() {
  return !B.units.some(u => u.alive && u.side === 'player');
}

function checkEnd() {
  if (B.result) return;
  if (objectiveMet()) { B.result = 'victory'; finishBattle(true); }
  else if (objectiveLost()) { B.result = 'defeat'; finishBattle(false); }
}

function finishBattle(win) {
  B.sel = null; B.moveMap = null;
  const m = B.mission;
  const rm = B.tier.rewardMult;
  const res = { win: win, skulls: 0, crystals: 0, xp: 0, levelUps: [], unlock: null };
  if (win) {
    res.skulls = Math.round(m.rewards.skulls * rm);
    res.crystals = Math.round(m.rewards.crystals * rm);
    res.xp = m.rewards.xp;
    Game.save.skulls += res.skulls;
    Game.save.crystals += res.crystals;
    Game.save.cleared[m.id] = (Game.save.cleared[m.id] || 0) + 1;
    const ti = TIERS.findIndex(t => t.id === B.tier.id);
    Game.save.stars[m.id] = Math.max(Game.save.stars[m.id] || 0, ti + 1);
    if (m.unlockUnit && Game.save.owned.indexOf(m.unlockUnit) < 0) {
      Game.save.owned.push(m.unlockUnit);
      res.unlock = UNIT_TYPES[m.unlockUnit].name;
    }
    for (const u of B.units) {
      if (u.side !== 'player') continue;
      const rec = Game.save.roster[u.type];
      rec.xp += res.xp;
      while (rec.xp >= xpNeeded(rec.level)) {
        rec.xp -= xpNeeded(rec.level);
        rec.level++;
        res.levelUps.push(UNIT_TYPES[u.type].name);
      }
    }
    // a squad-wide level-up listed every unit; dedupe for the victory panel
    res.levelUps = res.levelUps.filter(function (n, i, a) {
      return a.indexOf(n) === i;
    });
    SFX.win();
  } else {
    res.skulls = 25;
    Game.save.skulls += res.skulls;
    SFX.lose();
  }
  if (m.id === 'arena') {
    res.rating = win ? 25 : -10;
    Game.save.arenaRating = Math.max(0, (Game.save.arenaRating || 0) + res.rating);
    Game.save.arenaWins = (Game.save.arenaWins || 0) + (win ? 1 : 0);
  }
  saveGame();
  B.resultData = res;
}

// CONTINUE on the result screen: tutorial close, story interlude, or campaign.
function continueFromBattle() {
  if (B.missionIndex === 0) Game.save.tutorialDone = true;
  const mid = B.mission.id;
  if (STORY.post[mid] && !Game.save.storySeen[mid]) {
    Game.save.storySeen[mid] = true;
    Game.openStory({
      who: 'HIGH COMMAND', sprite: null,
      lines: [STORY.post[mid]]
    }, 'campaign');
    return;
  }
  Game.goto('campaign');
}

// --- abilities: data-driven effect interpreter -----------------------------------

function useAbility(u) {
  const ab = UNIT_TYPES[u.type].ability;
  if (!ab || u.cooldown > 0) return;
  u.cooldown = ab.cd;
  let fxSound = false;
  for (const fx of ab.fx) {
    if (fx.t === 'heal_self') {
      const heal = Math.round(u.maxHp * fx.pct);
      u.hp = Math.min(u.maxHp, u.hp + heal);
      FX.motes(u.px, u.py - 10, 14);
      FX.ring(u.px, u.py, 60, '#7dff9a');
      SFX.heal();
      addFloater(u.px, u.py - CONFIG.HEX_SIZE * 1.9, '+' + heal, '#5ad45f');
      fxSound = true;
    } else if (fx.t === 'dmg_aoe') {
      FX.ring(u.px, u.py - 10, 110, '#7fd4ff');
      const targets = B.units.filter(v => v.alive && v.side !== u.side &&
        Hex.dist(u.c, u.r, v.c, v.r) <= fx.area);
      for (const t of targets) attack(u, t, null, fx.mult);
      fxSound = true;
    } else if (fx.t === 'dmg_adj') {
      FX.ring(u.px, u.py, 80, '#f0913a');
      FX.dust(u.px, u.py + CONFIG.HEX_SIZE * 0.4, 16);
      SFX.stomp();
      const targets = B.units.filter(v => v.alive && v.side !== u.side &&
        Hex.dist(u.c, u.r, v.c, v.r) === 1);
      for (const t of targets) attack(u, t, null, fx.mult);
      fxSound = true;
    } else if (fx.t === 'buff_self') {
      addStatus(u, fx.status, fx.turns, fx.power);
      FX.ring(u.px, u.py, 70, '#5ad45f');
      addFloater(u.px, u.py - CONFIG.HEX_SIZE * 1.9,
        '+' + fx.power + ' ' + fx.status.toUpperCase(), '#5ad45f');
      fxSound = true;
    } else if (fx.t === 'deadeye') {
      u.deadeye = true;
      FX.motes(u.px, u.py - 14, 10);
      fxSound = true;
    } else if (fx.t === 'heal_aura') {
      FX.ring(u.px, u.py, 110, '#7dff9a');
      for (const v of B.units) {
        if (v.alive && v.side === u.side && Hex.dist(u.c, u.r, v.c, v.r) <= fx.area) {
          const heal = Math.round(v.maxHp * fx.pct);
          v.hp = Math.min(v.maxHp, v.hp + heal);
          FX.motes(v.px, v.py - 10, 8);
          addFloater(v.px, v.py - CONFIG.HEX_SIZE * 1.9, '+' + heal, '#5ad45f');
        }
      }
      SFX.heal();
      fxSound = true;
    } else if (fx.t === 'teleport') {
      B.dropMode = true;
      showMessage('SKY DROP: tap a tile');
      fxSound = true;
    }
  }
  if (!fxSound) SFX.ability();
  showMessage(ab.name + '!');
  B.shake = Math.max(B.shake, 5);
}

// --- turns ------------------------------------------------------------------------

function tickStatuses(side) {
  for (const u of B.units) {
    if (!u.alive || u.side !== side) continue;
    const burn = statusOf(u, 'burn');
    if (burn) {
      u.hp -= burn.power;
      addFloater(u.px, u.py - CONFIG.HEX_SIZE * 1.5, '-' + burn.power, '#f0913a');
      FX.ember(u.px, u.py);
      if (u.hp <= 0) {
        u.hp = 0; u.alive = false;
        B.deaths.push({ unit: u, t: 0, dir: 1 });
        FX.smoke(u.px, u.py - 10, 10);
        SFX.death();
      }
    }
    const regen = statusOf(u, 'regen');
    if (regen && u.alive) {
      u.hp = Math.min(u.maxHp, u.hp + regen.power);
      FX.motes(u.px, u.py - 10, 5);
    }
    for (let i = u.statuses.length - 1; i >= 0; i--) {
      const s = u.statuses[i];
      if (s.id === 'deadeye') continue;
      s.turns--;
      if (s.turns <= 0) u.statuses.splice(i, 1);
    }
    // lava burns whatever stands in it
    if (u.alive && tileAt(u.c, u.r) === '~' && !statusOf(u, 'burn')) {
      addStatus(u, 'burn', 2, TERRAIN['~'].burn);
      addFloater(u.px, u.py - CONFIG.HEX_SIZE * 1.5, 'BURN', '#f0913a');
    }
  }
}

function endPlayerTurn() {
  if (B.phase !== 'player' || busy() || B.result) return;
  B.sel = null; B.moveMap = null; B.dropMode = false;
  startEnemyTurn();
}

function startEnemyTurn() {
  B.phase = 'enemy';
  tickStatuses('enemy');
  if (checkEndAfterTick()) return;
  B.aiList = B.units.filter(u => u.alive && u.side === 'enemy').map(u => u.id);
  B.aiIdx = 0;
  B.enemyDelay = 0.35;
  showMessage('ENEMY TURN');
}

function checkEndAfterTick() {
  if (B.result) return true;
  if (objectiveLost()) { B.result = 'defeat'; finishBattle(false); return true; }
  if (objectiveMet()) { B.result = 'victory'; finishBattle(true); return true; }
  return false;
}

function startPlayerTurn() {
  B.turn++;
  B.phase = 'player';
  tickStatuses('player');
  if (checkEndAfterTick()) return;
  for (const u of B.units) {
    if (u.side !== 'player') continue;
    u.acted = false; u.moved = false; u.attacked = false;
    u.overwatchUsed = false;
    if (u.cooldown > 0) u.cooldown--;
  }
  computeThreat();
  showMessage('YOUR TURN');
  autoSelectNext();
}

// --- enemy AI -----------------------------------------------------------------------

function overwatchReact(e, done) {
  for (const p of B.units) {
    if (!p.alive || p.side !== 'player' || p.overwatchUsed) continue;
    if (!UNIT_TYPES[p.type].overwatch) continue;
    if (Hex.dist(p.c, p.r, e.c, e.r) > p.range) continue;
    if (!losClear(p, e)) continue;
    p.overwatchUsed = true;
    attack(p, e, done, 0.8);
    showMessage('OVERWATCH!');
    return true;
  }
  done();
  return false;
}

function stepEnemy() {
  while (B.aiIdx < B.aiList.length) {
    const e = unitById(B.aiList[B.aiIdx]);
    if (e && e.alive) break;
    B.aiIdx++;
  }
  if (B.aiIdx >= B.aiList.length) { startPlayerTurn(); return; }
  const e = unitById(B.aiList[B.aiIdx]);
  const targets = B.units.filter(u => u.alive && u.side === 'player');
  const done = function () { B.aiIdx++; B.enemyDelay = CONFIG.ENEMY_ACTION_MS / 1000; };
  if (!targets.length) { done(); return; }

  const inR = targets.filter(t => t.alive &&
    Hex.dist(e.c, e.r, t.c, t.r) <= e.range && losClear(e, t));
  if (inR.length) {
    inR.sort(function (a, b) { return a.hp - b.hp; });
    attack(e, inR[0], done);
    return;
  }

  // no target in range: walk toward the nearest player unit
  const map = Hex.reachable({ c: e.c, r: e.r }, passableFor(e), e.move);
  let bestKey = null, bestD = Infinity;
  map.forEach(function (node, k) {
    const pos = Hex.unkey(k);
    let minD = Infinity;
    for (const t of targets) minD = Math.min(minD, Hex.dist(pos.c, pos.r, t.c, t.r));
    if (minD < bestD) { bestD = minD; bestKey = k; }
  });
  if (bestKey && bestKey !== Hex.key(e.c, e.r)) {
    moveUnit(e, bestKey, map, function () {
      // overwatch may punish the arrival before the enemy acts
      overwatchReact(e, function () {
        const after = targets.filter(t => t.alive &&
          Hex.dist(e.c, e.r, t.c, t.r) <= e.range && losClear(e, t));
        if (after.length) {
          after.sort(function (a, b) { return a.hp - b.hp; });
          attack(e, after[0], done);
        } else done();
      });
    });
  } else done();
}

// --- per-frame update ---------------------------------------------------------------

function updateBattle(dt) {
  for (let i = B.tweens.length - 1; i >= 0; i--) {
    const tw = B.tweens[i];
    tw.t += dt * 1000;
    const k = Math.min(1, tw.t / tw.dur);
    tw.onUpdate(k);
    if (k >= 1) {
      B.tweens.splice(i, 1);
      if (tw.onDone) tw.onDone();
    }
  }
  for (let i = B.floaters.length - 1; i >= 0; i--) {
    const f = B.floaters[i];
    f.t += dt;
    if (f.t > CONFIG.FLOATER_MS / 1000) B.floaters.splice(i, 1);
  }
  for (let i = B.deaths.length - 1; i >= 0; i--) {
    const dth = B.deaths[i];
    dth.t += dt;
    if (dth.t > 0.55) B.deaths.splice(i, 1);
  }
  for (let i = B.shots.length - 1; i >= 0; i--) {
    const s = B.shots[i];
    s.t += dt;
    // trail of fading sparks along the bolt's arc
    const tk = clamp01(s.t / s.dur);
    if (Math.random() < 0.7) {
      const tx = s.x + (s.tx - s.x) * tk;
      const ty = s.y + (s.ty - s.y) * tk - Math.sin(tk * Math.PI) * 26;
      FX.sparks(tx, ty, 1, s.c);
    }
    if (s.t >= s.dur) B.shots.splice(i, 1);
  }
  for (const u of B.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.anim && u.anim.squash > 0) {
      u.anim.squash = Math.max(0, u.anim.squash - dt * 4);
    }
    // HP bar ghost-drain: the red trail chases the real bar
    if (u.hpShow !== undefined) {
      const target = u.hp / u.maxHp;
      if (u.hpShow > target) u.hpShow = Math.max(target, u.hpShow - dt * 0.7);
      else u.hpShow = target;
    }
    if (u.spawn && !u.spawn.landed) {
      u.spawn.t += dt;
      if (u.spawn.t >= u.spawn.delay + u.spawn.dur) {
        u.spawn.landed = true;
        u.anim.squash = 0.85;                 // landing bounce
        FX.dust(u.px, u.py + CONFIG.HEX_SIZE * 0.4, 12);
        SFX.thud();
      }
    }
  }
  // ambient life: embers rise from lava, fireflies drift over grass
  B.ambT += dt;
  if (B.ambT > 0.16) {
    B.ambT = 0;
    for (let r = 0; r < CONFIG.BOARD_ROWS; r++) {
      for (let c = 0; c < CONFIG.BOARD_COLS; c++) {
        if (tileAt(c, r) === '~' && B.rng() < 0.45) {
          const p = Hex.center(c, r);
          FX.ember(p.x, p.y);
        }
      }
    }
    if (B.rng() < 0.5) {
      const c = Math.floor(B.rng() * CONFIG.BOARD_COLS);
      const r = Math.floor(B.rng() * CONFIG.BOARD_ROWS);
      if (tileAt(c, r) === '.') {
        const p = Hex.center(c, r);
        FX.flyAt(p.x + (B.rng() - 0.5) * 30, p.y + (B.rng() - 0.5) * 20);
      }
    }
  }
  if (B.shake > 0) B.shake = Math.max(0, B.shake - dt * 30);
  if (B.msgT > 0) B.msgT -= dt;
  if (B.cam && B.cam.t < B.cam.dur) B.cam.t += dt;
  if (B.result) { B.resultT += dt; return; }
  if (B.phase === 'enemy' && !busy()) {
    if (B.enemyDelay > 0) B.enemyDelay -= dt;
    else stepEnemy();
  }
}

// --- input ---------------------------------------------------------------------------

function battlePointer(x, y) {
  if (B.result) {
    if (B.resultT > 0.5 && inRect(x, y, 170, 634, 200, 54)) continueFromBattle();
    return;
  }
  if (inCircle(x, y, BTN_END.x, BTN_END.y, BTN_END.r)) { endPlayerTurn(); return; }
  if (inCircle(x, y, BTN_BACK.x, BTN_BACK.y, BTN_BACK.r)) { Game.goto('campaign'); return; }
  if (inCircle(x, y, BTN_THREAT.x, BTN_THREAT.y, BTN_THREAT.r)) {
    B.threat = !B.threat; SFX.click(); return;
  }
  if (B.phase !== 'player' || busy()) return;

  const u = B.sel;
  if (u && UNIT_TYPES[u.type].ability && u.cooldown === 0 &&
      inCircle(x, y, ABIL.x, ABIL.y, ABIL.r)) {
    useAbility(u);
    return;
  }

  const cell = Hex.pick(x, y);
  if (!cell) return;
  const clicked = unitAt(cell.c, cell.r);

  // sky drop teleport target
  if (u && B.dropMode) {
    if (!clicked && Hex.dist(u.c, u.r, cell.c, cell.r) <= 4 && tilePassable(cell.c, cell.r)) {
      u.c = cell.c; u.r = cell.r;
      const p = Hex.center(u.c, u.r);
      u.px = p.x; u.py = p.y;
      u.moved = true;
      B.dropMode = false;
      FX.dust(u.px, u.py + CONFIG.HEX_SIZE * 0.4, 12);
      SFX.thud();
      selectUnit(u);
      return;
    }
  }

  if (u) {
    // tap the selected unit: undo a move that has not attacked, else hold
    if (clicked === u) {
      if (u.moved && !u.attacked && u.prevPos) {
        u.c = u.prevPos.c; u.r = u.prevPos.r;
        u.prevPos = null;
        u.moved = false;
        const p = Hex.center(u.c, u.r);
        u.px = p.x; u.py = p.y;
        selectUnit(u);
        showMessage('MOVE UNDO');
        return;
      }
      u.acted = true; u.moved = true;
      B.sel = null; B.moveMap = null;
      autoSelectNext();
      return;
    }
    // attack an enemy in range (line of sight for ranged)
    if (clicked && clicked.side === 'enemy' && !u.attacked &&
        Hex.dist(u.c, u.r, clicked.c, clicked.r) <= u.range &&
        (u.range === 1 || losClear(u, clicked))) {
      attack(u, clicked, function () {
        u.attacked = true; u.acted = true;
        B.sel = null; B.moveMap = null;
        autoSelectNext();
      });
      return;
    }
    // move to a reachable empty tile
    const destKey = Hex.key(cell.c, cell.r);
    if (!clicked && B.moveMap && B.moveMap.has(destKey) &&
        destKey !== Hex.key(u.c, u.r)) {
      moveUnit(u, destKey, B.moveMap, function () {
        B.moveMap = null;
        if (!u.attacked && enemiesInRange(u).length) {
          selectUnit(u);           // stay selected to pick a target
        } else {
          u.acted = true;
          B.sel = null;
          autoSelectNext();
        }
      });
      return;
    }
    // select another ready unit, or deselect
    if (clicked && clicked.side === 'player' && !clicked.acted) {
      selectUnit(clicked);
      return;
    }
    B.sel = null; B.moveMap = null;
    return;
  }

  if (clicked && clicked.side === 'player' && !clicked.acted) selectUnit(clicked);
}

// --- drawing -------------------------------------------------------------------------

function drawBattle(ctx) {
  ctx.save();
  if (B.shake > 0) {
    ctx.translate((Math.random() - 0.5) * B.shake, (Math.random() - 0.5) * B.shake);
  }
  // kill-cam zoom pulse (pan slightly toward the action, punch in, settle)
  const cam = B.cam;
  if (cam && cam.t < cam.dur) {
    const k = cam.t / cam.dur;
    const z = 1 + (cam.zoom - 1) * Math.sin(k * Math.PI);
    const px = 270 + (cam.x - 270) * 0.35 * Math.sin(k * Math.PI);
    const py = 430 + (cam.y - 430) * 0.35 * Math.sin(k * Math.PI);
    ctx.translate(px, py);
    ctx.scale(z, z);
    ctx.translate(-px, -py);
  }
  drawBackdrop(ctx, B.bg);
  drawGodRays(ctx);
  drawFoliage(ctx);
  drawBoard(ctx);
  FX.draw(ctx);
  ctx.restore();
  drawBattleHUD(ctx);
  drawBattlePanel(ctx);
  drawFloaters(ctx);
  if (B.msgT > 0) drawMessage(ctx);
  const hint = tutorialHint();
  if (hint && B.msgT <= 0) {
    const pulse = 0.7 + 0.3 * Math.sin(performance.now() / 250);
    ctx.globalAlpha = pulse;
    drawRibbon(ctx, 60, 108, 420, 42, hint, 15);
    ctx.globalAlpha = 1;
  }
  if (B.result) drawResult(ctx);
}

function drawBoard(ctx) {
  for (let r = 0; r < CONFIG.BOARD_ROWS; r++) {
    for (let c = 0; c < CONFIG.BOARD_COLS; c++) {
      drawHexTile(ctx, c, r, tileAt(c, r));
    }
  }
  // objective zone tiles
  if (B.mission.zones) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 350);
    for (const z of B.mission.zones) {
      const p = Hex.center(z.c, z.r);
      hexPath(ctx, p.x, p.y, CONFIG.HEX_SIZE - 4);
      ctx.fillStyle = 'rgba(176,106,224,' + (0.16 + 0.14 * pulse).toFixed(2) + ')';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(200,140,255,' + (0.5 + 0.3 * pulse).toFixed(2) + ')';
      ctx.stroke();
    }
  }
  // threat overlay
  if (B.threat && B.threatTiles) {
    B.threatTiles.forEach(function (k) {
      const p = Hex.unkey(k);
      const center = Hex.center(p.c, p.r);
      hexPath(ctx, center.x, center.y, CONFIG.HEX_SIZE - 6);
      ctx.fillStyle = 'rgba(224,69,69,0.14)';
      ctx.fill();
    });
  }
  // movement / drop zones
  const u = B.sel;
  if (u && B.moveMap) {
    B.moveMap.forEach(function (node, k) {
      if (node.d === 0) return;
      const p = Hex.unkey(k);
      if (!unitAt(p.c, p.r)) drawZoneOverlay(ctx, p.c, p.r, CONFIG.COLORS.moveZone);
    });
  }
  if (u && B.dropMode) {
    for (let r = 0; r < CONFIG.BOARD_ROWS; r++) {
      for (let c = 0; c < CONFIG.BOARD_COLS; c++) {
        if (!unitAt(c, r) && tilePassable(c, r) && Hex.dist(u.c, u.r, c, r) <= 4) {
          drawZoneOverlay(ctx, c, r, 'rgba(79,195,247,0.30)');
        }
      }
    }
  }
  // attack zones
  if (u && !u.attacked && B.phase === 'player') {
    for (const e of enemiesInRange(u)) {
      if (u.range === 1 || losClear(u, e)) drawZoneOverlay(ctx, e.c, e.r, CONFIG.COLORS.attackZone);
    }
  }
  // selection ring
  if (u) {
    const p = Hex.center(u.c, u.r);
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 200);
    hexPath(ctx, p.x, p.y, CONFIG.HEX_SIZE - 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(87,211,100,' + pulse.toFixed(2) + ')';
    ctx.stroke();
  }
  // units, painter-sorted by row
  const sorted = B.units.filter(u2 => u2.alive)
    .sort(function (a, b) { return a.r - b.r || a.c - b.c; });
  for (const unit of sorted) drawBattleUnit(ctx, unit);
  // toppled units
  for (const dth of B.deaths) {
    const k = easeOutCubic(dth.t / 0.55);
    ctx.save();
    ctx.translate(dth.unit.px, dth.unit.py + CONFIG.HEX_SIZE * 0.55);
    ctx.rotate(dth.dir * k * Math.PI / 2);
    ctx.globalAlpha = 1 - k;
    drawUnitSprite(ctx, dth.unit, 0, -CONFIG.HEX_SIZE * 0.55);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // plasma bolts in flight
  for (const s of B.shots) {
    const k = clamp01(s.t / s.dur);
    const x = s.x + (s.tx - s.x) * k;
    const y = s.y + (s.ty - s.y) * k - Math.sin(k * Math.PI) * 26;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = s.c;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawBattleUnit(ctx, unit) {
  const t = UNIT_TYPES[unit.type];
  const s = CONFIG.HEX_SIZE;
  const a = unit.anim;
  const time = performance.now() / 1000;

  // spawn drop-in
  let yOff = 0, alpha = 1;
  if (unit.spawn) {
    const sp = unit.spawn;
    if (sp.t < sp.delay) return;                 // has not dropped yet
    const k = clamp01((sp.t - sp.delay) / sp.dur);
    yOff = -(1 - easeOutCubic(k)) * 170;
    alpha = Math.min(1, k * 3);
  }
  // idle bob + breathe, hit squash
  const bob = Math.sin(time * 2.2 + a.phase) * 1.8;
  const breathe = 1 + 0.012 * Math.sin(time * 2.2 + a.phase);
  const sq = a.squash;

  const spent = unit.side === 'player' && unit.acted && B.phase === 'player';
  const totalAlpha = alpha * (spent ? 0.55 : 1);

  drawFactionGlow(ctx, unit.px, unit.py, unit.side);
  drawShadowEllipse(ctx, unit.px, unit.py + s * 0.42, s * 0.62 * (1 + yOff / 400));
  ctx.save();
  ctx.translate(unit.px, unit.py + s * 0.55 + yOff + bob);
  ctx.rotate(a.lean || 0);
  ctx.scale(1 + sq * 0.18, (1 - sq * 0.22) * breathe);
  ctx.globalAlpha = totalAlpha;
  drawUnitSprite(ctx, unit, 0, -s * 0.55);
  ctx.restore();
  ctx.globalAlpha = 1;

  if (unit.flash > 0) {
    ctx.beginPath();
    ctx.arc(unit.px, unit.py - s * 0.6 + yOff, s * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,' + (unit.flash * 1.6).toFixed(2) + ')';
    ctx.fill();
  }
  // HP bar (follows the drop-in; red ghost trail shows recent damage)
  const bw = t.boss ? 76 : 56;
  const frac = unit.hp / unit.maxHp;
  const col = unit.side === 'player' ? CONFIG.COLORS.hpPlayer : CONFIG.COLORS.hpEnemy;
  const barY = unit.py - s * 1.62 + yOff;
  drawHPBar(ctx, unit.px - bw / 2, barY, bw, 8, frac, col, unit.hpShow);
  // status pips above the bar
  if (unit.statuses.length) {
    const pw = 14, gap = 3;
    const totalW = unit.statuses.length * pw + (unit.statuses.length - 1) * gap;
    let px = unit.px - totalW / 2;
    for (const st of unit.statuses) {
      const meta = STATUSES[st.id];
      ctx.beginPath();
      ctx.arc(px + pw / 2, barY - 10, pw / 2, 0, Math.PI * 2);
      ctx.fillStyle = meta.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.stroke();
      drawLabel(ctx, meta.label, px + pw / 2, barY - 10, 10, '#0a1420', 'center', 800);
      px += pw + gap;
    }
  }
  if (unit.side === 'enemy' && t.boss) {
    drawLabel(ctx, t.name, unit.px, barY - 24, 12, '#ffd75e', 'center');
  }
  // level chip for player units
  if (unit.side === 'player') {
    drawLabel(ctx, 'L' + unit.level, unit.px + bw / 2 + 12, barY + 4, 11,
      CONFIG.COLORS.goldLight, 'center');
  }
}

function objectiveLabel() {
  const o = B.mission.objective;
  if (o.type === 'hold') return 'HOLD ' + Math.min(B.turn, o.turns) + '/' + o.turns;
  if (o.type === 'zone') {
    let n = 0;
    for (const z of B.mission.zones) {
      const u = unitAt(z.c, z.r);
      if (u && u.side === 'player') n++;
    }
    return 'ZONE ' + n + '/' + o.count;
  }
  if (o.type === 'assassinate') return 'SLAY THE BOSS';
  return 'SLAY ALL';
}

function drawBattleHUD(ctx) {
  const enemiesLeft = B.units.filter(u => u.alive && u.side === 'enemy').length;
  drawChip(ctx, 12, 14, 104, 36, String(enemiesLeft), CONFIG.COLORS.red);
  drawRibbon(ctx, 128, 14, 284, 40, B.mission.name + '  [' + B.tier.label + ']', 17,
    { red: true });
  drawLabel(ctx, objectiveLabel(), 270, 68, 14, CONFIG.COLORS.goldLight, 'center', 800);
  // turn badge
  drawCircleButton(ctx, 470, 34, 28, { label: String(B.turn), size: 22 });
  drawLabel(ctx, 'TURN', 470, 70, 12, CONFIG.COLORS.textDim, 'center');
  // threat overlay toggle
  drawCircleButton(ctx, BTN_THREAT.x, BTN_THREAT.y, BTN_THREAT.r,
    { label: 'THREAT', size: 7 });
  if (B.threat) {
    // green dot marks the active state instead of overflowing text
    ctx.beginPath();
    ctx.arc(BTN_THREAT.x + 16, BTN_THREAT.y - 16, 6, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COLORS.green;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.stroke();
  }
  // boss banner with a framed health bar (mockup style)
  const boss = B.units.find(u => u.alive && u.side === 'enemy' &&
    UNIT_TYPES[u.type].boss);
  if (boss) {
    const bx = 150, bw = 280, by = 92, bh = 12;
    drawPanel(ctx, bx - 40, by - 18, bw + 56, 46, { gold: true, noStuds: true });
    // boss portrait medallion
    const mx = bx - 16, my = by + 5, mr = 17;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fillStyle = '#0a1420';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = CONFIG.COLORS.gold;
    ctx.stroke();
    const spr = Assets.sprite(UNIT_TYPES[boss.type].sprite);
    if (spr) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(mx, my, mr - 1, 0, Math.PI * 2);
      ctx.clip();
      const s = Math.max((mr * 2) / spr.width, (mr * 2) / spr.height) * 1.3;
      ctx.drawImage(spr, mx - spr.width * s / 2, my + mr - spr.height * s,
        spr.width * s, spr.height * s);
      ctx.restore();
    }
    drawLabel(ctx, UNIT_TYPES[boss.type].name, bx + 8, by - 6, 13,
      CONFIG.COLORS.goldLight, 'left', 800);
    drawHPBar(ctx, bx + 8, by + 4, bw - 16, bh, boss.hp / boss.maxHp,
      CONFIG.COLORS.hpEnemy, boss.hpShow);
  }
}

function drawBattlePanel(ctx) {
  // taller than before: the hint line used to sit on the bottom ornament
  drawPanel(ctx, 16, 658, 508, 172, { gold: true });
  const u = B.sel;
  if (u) {
    const t = UNIT_TYPES[u.type];
    // portrait medallion
    const mx = 76, my = 741, mr = 40;
    ctx.beginPath();
    ctx.arc(mx, my, mr + 4, 0, Math.PI * 2);
    const ring = ctx.createRadialGradient(mx - 10, my - 12, 4, mx, my, mr + 4);
    ring.addColorStop(0, CONFIG.COLORS.goldLight);
    ring.addColorStop(1, CONFIG.COLORS.goldDark);
    ctx.fillStyle = ring;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fillStyle = '#0a1420';
    ctx.fill();
    const spr = Assets.sprite(t.sprite);
    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, mr - 2, 0, Math.PI * 2);
    ctx.clip();
    if (spr) {
      const s = Math.max((mr * 2) / spr.width, (mr * 2) / spr.height) * 1.35;
      ctx.drawImage(spr, mx - spr.width * s / 2,
        my + mr - spr.height * s * 0.98, spr.width * s, spr.height * s);
    } else {
      drawChibiFallback(ctx, mx, my + mr - 6, { type: u.type, side: 'player' });
    }
    ctx.restore();
    // name + rank line, hint right-aligned on the same row
    const tx = 136;
    drawLabel(ctx, t.name, tx, 684, 20, CONFIG.COLORS.text);
    drawLabel(ctx, t.rarity.toUpperCase() + '  LVL ' + u.level +
      '  ARM ' + (u.armor + coverArmor(u)), tx, 706, 12,
      CONFIG.RARITY_COLORS[t.rarity]);
    drawLabel(ctx, u.acted ? 'UNIT DONE' :
      (u.moved && !u.attacked ? 'TAP UNIT = UNDO MOVE' : 'BLUE = MOVE, RED = ATTACK'),
      420, 706, 10, CONFIG.COLORS.gold, 'right', 800);
    // HP bar with the numbers inside it
    drawHPBar(ctx, tx, 716, 240, 16, u.hp / u.maxHp, CONFIG.COLORS.hpPlayer,
      u.hpShow);
    drawLabel(ctx, u.hp + ' / ' + u.maxHp, tx + 120, 724, 12, '#eaffea', 'center', 800);
    // stat icon row
    const stats = [
      ['sword', u.atk], ['shield', u.armor + coverArmor(u)],
      ['target', u.range], ['wing', u.move]
    ];
    stats.forEach(function (st, i) {
      const sx = tx + 10 + i * 62;
      drawIcon(ctx, st[0], sx, 752, 16, CONFIG.COLORS.gold);
      drawLabel(ctx, String(st[1]), sx + 16, 752, 15, CONFIG.COLORS.text, 'left', 800);
    });
    // damage preview / ability description (left of the ability disc,
    // clear of the portrait medallion)
    const inR = enemiesInRange(u).filter(e => u.range === 1 || losClear(u, e));
    if (inR.length && !u.attacked) {
      inR.sort(function (a, b) {
        return Hex.dist(u.c, u.r, a.c, a.r) - Hex.dist(u.c, u.r, b.c, b.r);
      });
      const e0 = inR[0];
      const arm = e0.armor + coverArmor(e0);
      const lo = Math.max(1, Math.round(u.atk * atkMult(u) * 0.9 - arm));
      const hi = Math.max(1, Math.round(u.atk * atkMult(u) * 1.1 * 1.5 - arm));
      drawLabel(ctx, 'PREDICTED vs ' + UNIT_TYPES[e0.type].name + ': ' + lo + '-' + hi,
        136, 780, 12, CONFIG.COLORS.cyan);
    } else if (t.ability) {
      drawLabel(ctx, t.ability.name + ': ' + t.ability.desc, 136, 780, 12,
        CONFIG.COLORS.cyan);
    }
    // ability button with a bolt badge
    if (t.ability) {
      const ready = u.cooldown === 0;
      if (ready) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 250);
        ctx.beginPath();
        ctx.arc(ABIL.x, ABIL.y, ABIL.r + 4 + pulse * 4, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(127,212,255,' + (0.35 + 0.4 * pulse).toFixed(2) + ')';
        ctx.stroke();
      }
      drawCircleButton(ctx, ABIL.x, ABIL.y, ABIL.r, ready ?
        { disc: 'ui_ability' } :
        { disc: 'ui_ability', cooldown: { left: u.cooldown, frac: u.cooldown / t.ability.cd } });
      // short ability name inside the disc - the label outside collided
      // with the panel's corner ornament
      drawLabel(ctx, t.ability.name.split(' ')[0], ABIL.x, ABIL.y + 15, 8,
        ready ? '#eaffea' : CONFIG.COLORS.textDim, 'center', 800);
    }
  } else {
    drawLabel(ctx, B.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN...', 270, 702, 26,
      B.phase === 'player' ? CONFIG.COLORS.gold : CONFIG.COLORS.red, 'center', 800);
    drawLabel(ctx, B.phase === 'player' ?
      'Tap one of your warriors to give orders.' : 'The enemy is advancing...',
      270, 738, 16, CONFIG.COLORS.text, 'center');
    const ready = readyUnits('player').length;
    drawLabel(ctx, ready + ' of ' + B.squad.length + ' warriors ready', 270, 768, 14,
      CONFIG.COLORS.textDim, 'center');
  }
  // bottom buttons
  drawCircleButton(ctx, BTN_BACK.x, BTN_BACK.y, BTN_BACK.r,
    { label: 'RETREAT', size: 12 });
  const endReady = B.phase === 'player' && !busy() && !B.result;
  ctx.globalAlpha = endReady ? 1 : 0.55;
  drawCircleButton(ctx, BTN_END.x, BTN_END.y, BTN_END.r,
    { label: 'END', sub: 'TURN', size: 17, laurel: true, disc: 'ui_endturn' });
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx) {
  for (const f of B.floaters) {
    const k = f.t / (CONFIG.FLOATER_MS / 1000);
    ctx.globalAlpha = 1 - k * k;
    // pop-in scale on the first frames
    let scale = 1;
    if (f.t < 0.14) scale = 1 + (1 - f.t / 0.14) * 0.9;
    ctx.save();
    ctx.translate(f.x, f.y - k * 34);
    ctx.scale(scale, scale);
    drawLabel(ctx, f.text, 0, 0, 20, f.color, 'center', 800);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

function drawMessage(ctx) {
  const a = Math.min(1, B.msgT / 0.3);
  // slide in from the left with an ease-out, hold, fade
  const elapsed = 1.2 - B.msgT;
  const slide = 1 - easeOutCubic(clamp01(elapsed / 0.22));
  ctx.globalAlpha = a;
  drawRibbon(ctx, 120 - slide * 260, 400, 300, 52, B.msg, 26);
  ctx.globalAlpha = 1;
}

function drawResult(ctx) {
  const d = B.resultData;
  ctx.fillStyle = 'rgba(4,8,16,0.74)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  const k = Math.min(1, B.resultT / 0.4);
  ctx.globalAlpha = k;
  const py = 190;
  drawPanel(ctx, 60, py, 420, 512, { gold: true });
  // emblem pops in with a back-ease
  const emb = Assets.imgs['emblem_skull'];
  const pop = easeOutBack(B.resultT / 0.45);
  if (emb) {
    const s = Math.min(240 / emb.width, 150 / emb.height) * pop;
    ctx.drawImage(emb, 270 - emb.width * s / 2, py + 14 + (150 - emb.height * s) / 2,
      emb.width * s, emb.height * s);
  } else {
    ctx.beginPath();
    ctx.arc(270, py + 84, 54, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COLORS.gold;
    ctx.fill();
  }
  drawLabel(ctx, d.win ? 'VICTORY!' : 'DEFEAT', 270, py + 208, 42,
    d.win ? '#ffd75e' : '#ff6b5e', 'center', 800);
  drawLabel(ctx, B.mission.name + '  [' + B.tier.label + ']', 270, py + 246, 18,
    CONFIG.COLORS.text, 'center');
  let ly = py + 278;
  const ck = easeOutCubic((B.resultT - 0.35) / 0.8);   // reward count-up
  if (d.rating != null) {
    drawLabel(ctx, 'ARENA RATING   ' + (d.rating > 0 ? '+' : '') + d.rating +
      '  (' + (Game.save.arenaRating || 0) + ' ' + arenaRankName() + ')',
      270, ly, 15, CONFIG.COLORS.purple, 'center', 800);
    ly += 30;
  }
  if (d.win) {
    drawLabel(ctx, 'SKULLS   +' + Math.round(d.skulls * ck), 270, ly, 19, '#ffd75e', 'center'); ly += 29;
    drawLabel(ctx, 'CRYSTALS   +' + Math.round(d.crystals * ck), 270, ly, 19, '#7fd4ff', 'center'); ly += 29;
    drawLabel(ctx, 'SQUAD XP   +' + Math.round(d.xp * ck) + ' each', 270, ly, 19, '#9fe8a0', 'center'); ly += 29;
    if (d.unlock) {
      drawLabel(ctx, 'NEW UNIT: ' + d.unlock, 270, ly, 17, '#ffd75e', 'center', 800); ly += 27;
    }
    if (d.levelUps.length) {
      drawLabel(ctx, 'LEVEL UP!', 270, ly, 20, '#ffd75e', 'center', 800); ly += 25;
      drawLabel(ctx, d.levelUps.join(', '), 270, ly, 13, CONFIG.COLORS.text, 'center');
    }
  } else {
    drawLabel(ctx, 'SKULLS   +' + d.skulls + ' consolation', 270, ly, 18, '#ffd75e', 'center');
    ly += 36;
    drawLabel(ctx, 'Level your squad in the CHARACTERS screen', 270, ly, 14,
      CONFIG.COLORS.textDim, 'center');
  }
  drawButton(ctx, 170, py + 444, 200, 54, 'CONTINUE');
  ctx.globalAlpha = 1;
}