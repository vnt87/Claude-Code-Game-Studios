// ---------------------------------------------------------------------------
// Bootstrap: screen manager, game loop, input routing, save/load, sound.
// ---------------------------------------------------------------------------

const Game = {
  screen: 'campaign',
    save: null,
    missionIndex: 0,
    screenT: 0,
    cam: 0,          // scroll offset for campaign / roster screens
    pre: null,       // pre-battle pick state
    forge: { phase: 'idle', sel: -1, t: 0 },
    story: null,
    resetArm: false,

  goto(screen) {
    const g = this;
    Trans.start(function () {
      g.screen = screen;
      g.screenT = 0;
      g.cam = 0;
      B = null;
    });
  },

  startMission(i, tierId, squadIds) {
    const g = this;
    Trans.start(function () {
      g.missionIndex = i;
      if (i >= 0) Game.save.tiers[MISSIONS[i].id] = tierId || 'veteran';
      if (squadIds) Game.save.squad = squadIds.slice();
      spendEnergy(CONFIG.ENERGY_COST);
      startBattle(i, tierId, squadIds);
      g.screen = 'battle';
      g.screenT = 0;
    });
  },

  // pre-battle screen state (squad + tier pick)
  openPre(i) {
    this.pre = {
      mission: i,
      arena: false,
      tier: Game.save.tiers[MISSIONS[i].id] || 'veteran',
      squad: (Game.save.squad || []).slice()
    };
    this.screen = 'prebattle';
    this.screenT = 0;
  },

  // gauntlet arena entry: seeded rivals + squad pick
  openArena() {
    this.arenaMission = makeArenaMission();
    this.pre = {
      mission: -1,
      arena: true,
      tier: 'veteran',
      squad: (Game.save.squad || []).slice()
    };
    this.screen = 'prebattle';
    this.screenT = 0;
  },

  // story interlude: build state and switch screens
  openStory(story, next) {
    const g = this;
    this.story = story;
    this.story.next = next;
    Trans.start(function () {
      g.screen = 'story';
      g.screenT = 0;
    });
  },

  openForge() {
    this.forge = { phase: 'idle', sel: -1, t: 0 };
    this.goto('forge');
  }
};

function defaultSave() {
  return {
    version: 3,
    skulls: 200,
    crystals: 40,
    roster: {
      templar: { level: 1, xp: 0 },
      gunner: { level: 1, xp: 0 },
      walker: { level: 1, xp: 0 }
    },
    owned: DEFAULT_OWNED.slice(),
    squad: DEPLOY.map(d => d.t),
    stars: {},
    tiers: {},
    cleared: {},
    arenaRating: 0,
    arenaWins: 0,
    dailyDate: '',
    energy: CONFIG.ENERGY_MAX,
    energyAt: Date.now(),
    ranks: {},       // unit -> promotion star rank (0..3)
    shards: {},      // unit -> promotion shards
    gear: {},        // unit -> { weapon, armor, relic }
    inventory: [],   // unequipped gear ids
    tutorialDone: false,
    storySeen: {},
    settings: { musicVol: 1, sfxVol: 1 }
  };
}

function loadGame() {
  try {
    const raw = localStorage.getItem(CONFIG.SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      const d = defaultSave();
      // merge so old saves survive new fields
      Game.save = Object.assign(d, s);
      Game.save.roster = Object.assign(d.roster, s.roster || {});
      Game.save.settings = Object.assign(d.settings, s.settings || {});
      if (!Game.save.owned || !Game.save.owned.length) {
        Game.save.owned = DEFAULT_OWNED.slice();
      }
      if (!Game.save.squad || Game.save.squad.length !== 3) {
        Game.save.squad = DEPLOY.map(d => d.t);
      }
      return;
    }
  } catch (e) { /* corrupted save - start fresh */ }
  Game.save = defaultSave();
}

function saveGame() {
  try {
    localStorage.setItem(CONFIG.SAVE_KEY, JSON.stringify(Game.save));
  } catch (e) { /* private mode etc. - play without persistence */ }
}

// --- sound lives in audio.js (SFX + Music); M toggles mute -------------------

// --- canvas + main loop --------------------------------------------------------

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let DPR = 1;

function setupCanvas() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = CONFIG.WIDTH * DPR;
  canvas.height = CONFIG.HEIGHT * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function layoutBoard() {
  const s = CONFIG.HEX_SIZE;
  const spanW = s * Hex.SQRT3 * (CONFIG.BOARD_COLS + 0.5);
  CONFIG.BOARD_X = (CONFIG.WIDTH - spanW) / 2 + s * Hex.SQRT3 / 2;
  CONFIG.BOARD_Y = CONFIG.BOARD_TOP + s;
}

let lastT = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;

  Game.screenT += dt;
  FX.update(dt);
  Trans.update(dt);
  if (Game.forge && Game.forge.phase === 'open') Game.forge.t += dt;
  Music.set(Game.screen === 'battle' && B
    ? (B.units.some(u => u.alive && u.side === 'enemy' && UNIT_TYPES[u.type].boss)
        ? 'boss' : 'battle')
    : 'menu');
  Music.update();

  // hit-stop freezes the simulation but keeps drawing
  let frozen = false;
  if (FX.hitStop > 0) { FX.hitStop -= dt; frozen = true; }

  ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  if (Game.screen === 'battle' && B) {
    if (!frozen) updateBattle(dt);
    drawBattle(ctx);
  } else if (Game.screen === 'prebattle') {
    drawPrebattle(ctx);
  } else if (Game.screen === 'roster') {
    drawRoster(ctx);
  } else if (Game.screen === 'forge') {
    drawForge(ctx);
  } else if (Game.screen === 'settings') {
    drawSettings(ctx);
  } else if (Game.screen === 'story' && Game.story) {
    drawStory(ctx);
  } else if (Game.screen === 'help') {
    drawHelp(ctx);
  } else {
    drawCampaign(ctx);
  }
  Trans.draw(ctx);
  requestAnimationFrame(frame);
}

function pointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (CONFIG.WIDTH / rect.width),
    y: (e.clientY - rect.top) * (CONFIG.HEIGHT / rect.height)
  };
}

function onPointerDown(e) {
  SFX.ensure();
  const p = pointerPos(e);
  Press.x = p.x; Press.y = p.y; Press.t = 0;
  if (Game.screen === 'battle' && B) battlePointer(p.x, p.y);
  else if (Game.screen === 'prebattle') prebattlePointer(p.x, p.y);
  else if (Game.screen === 'roster') rosterPointer(p.x, p.y);
  else if (Game.screen === 'forge') forgePointer(p.x, p.y);
  else if (Game.screen === 'settings') settingsPointer(p.x, p.y);
  else if (Game.screen === 'story') storyPointer(p.x, p.y);
  else if (Game.screen === 'help') helpPointer(p.x, p.y);
  else campaignPointer(p.x, p.y);
}

// --- boot -----------------------------------------------------------------------

const ASSET_KEYS = [
  'unit_templar', 'unit_gunner', 'unit_walker',
  'unit_dread', 'unit_sniper', 'unit_medic', 'unit_storm',
  'enemy_ork', 'enemy_chaos', 'enemy_tyrant', 'enemy_warlord', 'enemy_gorgon',
  'hex_grass', 'hex_dirt', 'hex_stone', 'hex_lava',
  'banner_ork', 'banner_chaos', 'banner_tyrant', 'banner_canyon', 'banner_hive',
  'emblem_skull',
  'crate_common', 'crate_elite',
  'icon_weapon', 'icon_armor', 'icon_trinket', 'icon_shard', 'icon_energy',
  'icon_crown',
  'bg_forest', 'bg_wasteland', 'bg_canyon', 'bg_hive',
  'ui_panel', 'ui_panel_sel', 'ui_ribbon_blue', 'ui_ribbon_red',
  'ui_button', 'ui_chip', 'ui_medallion', 'ui_star_gold', 'ui_star_empty',
  'ui_divider', 'ui_title', 'ui_endturn', 'ui_ability'
];

function boot() {
  loadGame();
  applyVolumes();
  setupCanvas();
  layoutBoard();
  window.addEventListener('resize', () => { setupCanvas(); layoutBoard(); });
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') SFX.on = !SFX.on;
  });
  // #battle / #roster / #help / #pre open a screen directly (handy for testing)
  const hash = (location.hash || '').replace('#', '');
  if (hash === 'battle') Game.startMission(0);
  else if (hash === 'pre') Game.openPre(0);
  else if (hash === 'roster') Game.screen = 'roster';
  else if (hash === 'help') Game.screen = 'help';
  // wheel scrolls the campaign / roster lists
  canvas.addEventListener('wheel', (e) => {
    if (Game.screen !== 'campaign' && Game.screen !== 'roster') return;
    const max = Game.screen === 'roster' ? rosterMax() : camMax();
    Game.cam = Math.max(0, Math.min(max, Game.cam + e.deltaY));
  });
  Assets.load(ASSET_KEYS, () => {
    document.getElementById('loading').style.display = 'none';
    requestAnimationFrame(frame);
  });
}

boot();