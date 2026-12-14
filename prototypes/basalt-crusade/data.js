// ---------------------------------------------------------------------------
// Unit archetypes, statuses, terrain, missions and progression rules.
// ---------------------------------------------------------------------------

const UNIT_TYPES = {
  // ---- player squad -------------------------------------------------------
  templar: {
    name: 'CASTELLAN VEX', title: 'Knight-Errant', rarity: 'Epic', side: 'player',
    hp: 120, atk: 34, armor: 10, move: 3, range: 1,
    sprite: 'unit_templar',
    ability: { name: 'AEGIS', cd: 3, desc: 'Restore 25% max HP', fx: [{ t: 'heal_self', pct: 0.25 }] }
  },
  gunner: {
    name: 'SERA VINDICTA', title: 'Plasma Gunner', rarity: 'Legendary', side: 'player',
    hp: 80, atk: 30, armor: 4, move: 3, range: 3,
    sprite: 'unit_gunner',
    ability: { name: 'PLASMA BURST', cd: 3, desc: 'Hit every enemy within 2 for 60% ATK', fx: [{ t: 'dmg_aoe', area: 2, mult: 0.6 }] }
  },
  walker: {
    name: 'BASALT CLAW', title: 'War Walker', rarity: 'Rare', side: 'player',
    hp: 100, atk: 26, armor: 8, move: 2, range: 1,
    sprite: 'unit_walker',
    ability: { name: 'SEISMIC STOMP', cd: 2, desc: 'Hit all adjacent enemies for 80% ATK', fx: [{ t: 'dmg_adj', mult: 0.8 }] }
  },
  dread: {
    name: 'IRONCLAD DREAD', title: 'Siege Walker', rarity: 'Rare', side: 'player',
    hp: 150, atk: 28, armor: 14, move: 2, range: 1,
    sprite: 'unit_dread', overwatch: true,
    ability: { name: 'BULWARK', cd: 3, desc: '+8 armour to self for 2 turns', fx: [{ t: 'buff_self', status: 'cover', turns: 2, power: 8 }] }
  },
  sniper: {
    name: 'VOIDSTRIKE LANCE', title: 'Sharpshooter', rarity: 'Epic', side: 'player',
    hp: 70, atk: 40, armor: 3, move: 2, range: 4,
    sprite: 'unit_sniper',
    ability: { name: 'DEADEYE', cd: 3, desc: 'Next shot always crits (+30% vs range 3)', fx: [{ t: 'deadeye' }] }
  },
  medic: {
    name: 'SANCTUM MEDICAE', title: 'Field Medic', rarity: 'Rare', side: 'player',
    hp: 85, atk: 16, armor: 6, move: 3, range: 2,
    sprite: 'unit_medic',
    ability: { name: 'MEND AURA', cd: 2, desc: 'Heal all allies within 2 for 20% max HP', fx: [{ t: 'heal_aura', area: 2, pct: 0.2 }] }
  },
  storm: {
    name: 'STORM ASSAULT', title: 'Jump Trooper', rarity: 'Epic', side: 'player',
    hp: 95, atk: 32, armor: 6, move: 4, range: 1,
    sprite: 'unit_storm', overwatch: true,
    ability: { name: 'SKY DROP', cd: 3, desc: 'Teleport to any empty tile within 4', fx: [{ t: 'teleport', range: 4 }] }
  },

  // ---- enemies -------------------------------------------------------------
  ork: {
    name: 'ORK BOY', title: '', rarity: 'Common', side: 'enemy',
    hp: 60, atk: 18, armor: 3, move: 3, range: 1, sprite: 'enemy_ork'
  },
  chaos: {
    name: 'CHAOS MARINE', title: '', rarity: 'Common', side: 'enemy',
    hp: 90, atk: 24, armor: 6, move: 2, range: 2, sprite: 'enemy_chaos'
  },
  tyrant: {
    name: 'HIVE TYRANT', title: 'Boss of the Gorgon Warp', rarity: 'Legendary', side: 'enemy',
    hp: 280, atk: 30, armor: 8, move: 3, range: 1, sprite: 'enemy_tyrant', boss: true
  },
  warlord: {
    name: 'CHAOS WARLORD', title: 'Boss of the Ashen Causeway', rarity: 'Legendary', side: 'enemy',
    hp: 240, atk: 32, armor: 9, move: 3, range: 1, sprite: 'enemy_warlord', boss: true
  },
  gorgon: {
    name: 'HIVE GORGON', title: 'Raid Boss of the Undercroft', rarity: 'Legendary', side: 'enemy',
    hp: 320, atk: 34, armor: 10, move: 2, range: 1, sprite: 'enemy_gorgon', boss: true
  }
};

// --- statuses (data-driven; applied in battle.js, drawn as pips) -------------

const STATUSES = {
  burn:    { label: 'B', color: '#f0913a', desc: 'Takes its power as damage at turn start' },
  rend:    { label: 'R', color: '#e04545', desc: 'ATK reduced by its power' },
  cover:   { label: 'C', color: '#5ad45f', desc: 'Armour increased by its power' },
  regen:   { label: 'G', color: '#7dff9a', desc: 'Heals its power at turn start' },
  rally:   { label: 'A', color: '#f2c14e', desc: 'ATK increased by its power' },
  deadeye: { label: 'D', color: '#7fd4ff', desc: 'Next shot always crits' }
};

// --- terrain table -------------------------------------------------------------
//   '.' grass  ',' dirt  '=' stone/ruins  'x' rock  '~' lava  'w' water  'b' bridge
const TERRAIN = {
  '.': { cover: 4 },
  '=': { cover: 2 },
  ',': {},
  'b': {},
  'x': { block: true, los: true },
  'w': { block: true, los: true },
  '~': { burn: 6 }
};

// Fixed deployment tiles for the player squad (row, col) - keep these tiles
// open on every mission map.
const DEPLOY = [
  { t: 'templar', c: 2, r: 7 },
  { t: 'gunner',  c: 4, r: 7 },
  { t: 'walker',  c: 3, r: 6 }
];

// Units owned at first launch; more unlock via mission rewards.
const DEFAULT_OWNED = ['templar', 'gunner', 'walker'];

// --- difficulty tiers ----------------------------------------------------------

const TIERS = [
  { id: 'recruit', mult: 0.8,  rewardMult: 0.8, label: 'RECRUIT' },
  { id: 'veteran', mult: 1.0,  rewardMult: 1.0, label: 'VETERAN' },
  { id: 'crusade', mult: 1.3,  rewardMult: 1.5, label: 'CRUSADE' }
];

function tierById(id) {
  return TIERS.find(t => t.id === id) || TIERS[1];
}

// --- missions -------------------------------------------------------------------
// objective: slay (default) | hold N turns | zone control | assassinate boss

const MISSIONS = [
  {
    id: 'indomitrus', name: 'INDOMITUS', sub: 'Ork raiders breach the green gate',
    banner: 'banner_ork', objective: { type: 'slay' },
    tiles: [
      '=..,=.',
      '=..x..,',
      '..=..,.',
      ',..==.x',
      '=.,..=.',
      '..x..,=',
      '=..=..,',
      '.,..=..'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'ork', c: 5, r: 0 },
      { t: 'ork', c: 3, r: 1 }
    ],
    rewards: { skulls: 150, crystals: 60, xp: 30 }
  },
  {
    id: 'fallofkarn', name: 'FALL OF KARN', sub: 'A chaos warband ambushes the causeway',
    banner: 'banner_chaos', objective: { type: 'slay' },
    tiles: [
      ',=..=..',
      '..~..=.',
      '=.,,.=x',
      '.x=.=..',
      '..=,x.,',
      '=..,=..',
      '.,=..=.',
      '=..=..,'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'ork', c: 5, r: 0 },
      { t: 'chaos', c: 3, r: 1 }
    ],
    rewards: { skulls: 220, crystals: 90, xp: 40 }
  },
  {
    id: 'hivegorgon', name: 'HIVE GORGON', sub: 'Slay the Hive Tyrant lurking in the warp',
    banner: 'banner_tyrant', objective: { type: 'slay' },
    tiles: [
      '.=,.=..',
      ',..~..=',
      '..=x.,.',
      'x.,=.=x',
      '=..,x..',
      '.,=..,=',
      '=.,=..=',
      '.,..=..'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'ork', c: 5, r: 0 },
      { t: 'tyrant', c: 3, r: 1 }
    ],
    rewards: { skulls: 400, crystals: 160, xp: 60 }
  },
  {
    id: 'canyonpass', name: 'CANYON PASS', sub: 'Hold the canyon mouth for six turns',
    banner: 'banner_canyon', objective: { type: 'hold', turns: 6 },
    tiles: [
      '=..,..=',
      ',.x..,.',
      '=.,,.=.',
      '..=x..,',
      ',..=.,=',
      '=.,..x.',
      '.,=.,=.',
      '=..,=..'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'ork', c: 5, r: 0 },
      { t: 'chaos', c: 3, r: 1 }
    ],
    rewards: { skulls: 260, crystals: 110, xp: 45 },
    unlockUnit: 'dread'
  },
  {
    id: 'ashencauseway', name: 'ASHEN CAUSEWAY', sub: 'The warlord guards the burning bridge',
    banner: 'banner_canyon', objective: { type: 'assassinate' },
    tiles: [
      '..,=,..',
      '=..w..=',
      '..xw,..'
      ,'.=w.=.',
      '=..w..x',
      '..,w.,.',
      '=.,b,=.',
      '.,.=,..'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'warlord', c: 3, r: 1 },
      { t: 'ork', c: 5, r: 2 }
    ],
    rewards: { skulls: 320, crystals: 140, xp: 50 },
    unlockUnit: 'sniper'
  },
  {
    id: 'hiveundercroft', name: 'HIVE UNDERCROFT', sub: 'Hold the warp nodes against the swarm',
    banner: 'banner_hive', objective: { type: 'zone', count: 2 },
    zones: [{ c: 2, r: 4 }, { c: 4, r: 4 }, { c: 3, r: 3 }],
    tiles: [
      '=..x..=',
      '.,w..,.',
      '=..w.x.',
      'x.,=..,',
      '.,=x.w.',
      '=..,=..',
      '.,=.,=.',
      '=..,=..'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'ork', c: 3, r: 0 },
      { t: 'ork', c: 5, r: 0 },
      { t: 'chaos', c: 2, r: 1 }
    ],
    rewards: { skulls: 380, crystals: 160, xp: 55 },
    unlockUnit: 'medic'
  },
  {
    id: 'mirrorindomitus', name: 'INDOMITUS MIRROR', sub: 'The raiders return in greater numbers',
    banner: 'banner_ork', objective: { type: 'slay' },
    tiles: [
      '=..,=.',
      '=..x..,',
      '..=..,.',
      ',..==.x',
      '=.,..=.',
      '..x..,=',
      '=..=..,',
      '.,..=..'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'ork', c: 5, r: 0 },
      { t: 'chaos', c: 3, r: 1 },
      { t: 'ork', c: 3, r: 2 }
    ],
    rewards: { skulls: 300, crystals: 130, xp: 45 },
    unlockUnit: 'storm'
  },
  {
    id: 'mirrorfallofkarn', name: 'FALL OF KARN MIRROR', sub: 'The warband hunts you back',
    banner: 'banner_chaos', objective: { type: 'slay' },
    tiles: [
      ',=..=..',
      '..~..=.',
      '=.,,.=x',
      '.x=.=..',
      '..=,x.,',
      '=..,=..',
      '.,=..=.',
      '=..=..,'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'chaos', c: 3, r: 1 },
      { t: 'chaos', c: 5, r: 2 },
      { t: 'ork', c: 2, r: 4 }
    ],
    rewards: { skulls: 340, crystals: 150, xp: 50 }
  },
  {
    id: 'gorgonwar', name: 'THE GORGON WAR', sub: 'Assassinate the Hive Gorgon itself',
    banner: 'banner_hive', objective: { type: 'assassinate' },
    tiles: [
      '.=,.=..',
      ',..~..=',
      '..=x.,.',
      'x.,=.=x',
      '=..,x..',
      '.,=..,=',
      '=.,=..=',
      '.,..=..'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'ork', c: 5, r: 0 },
      { t: 'gorgon', c: 3, r: 1 },
      { t: 'chaos', c: 3, r: 3 }
    ],
    rewards: { skulls: 500, crystals: 220, xp: 70 }
  },
  {
    id: 'bastionofash', name: 'BASTION OF ASH', sub: 'Hold the burning bastion for seven turns',
    banner: 'banner_chaos', objective: { type: 'hold', turns: 7 },
    tiles: [
      '=..x..=',
      '..,.=..',
      '=.,,.,=',
      'x.=.~.=',
      '=.,=,.,',
      '..=.,=.',
      '=.,=.,=',
      '.,..=..'
    ],
    enemies: [
      { t: 'chaos', c: 1, r: 0 },
      { t: 'chaos', c: 5, r: 0 },
      { t: 'ork', c: 2, r: 1 },
      { t: 'ork', c: 4, r: 1 }
    ],
    rewards: { skulls: 380, crystals: 160, xp: 55 }
  },
  {
    id: 'warpstorm', name: 'WARPSTORM', sub: 'Claim the warp nodes before the storm closes',
    banner: 'banner_tyrant', objective: { type: 'zone', count: 2 },
    zones: [{ c: 1, r: 4 }, { c: 3, r: 2 }, { c: 5, r: 4 }],
    tiles: [
      ',.=..,.',
      '..x..=.',
      '=.,w.,=',
      '..w..,.',
      '=.,w.=x',
      '.,.=..,',
      '=..,=..',
      '.,=..=.'
    ],
    enemies: [
      { t: 'tyrant', c: 3, r: 0 },
      { t: 'ork', c: 1, r: 1 },
      { t: 'ork', c: 5, r: 1 }
    ],
    rewards: { skulls: 440, crystals: 190, xp: 60 }
  },
  {
    id: 'crusadersend', name: 'CRUSADE SEND', sub: 'The warlord makes a last stand at the pass',
    banner: 'banner_canyon', objective: { type: 'assassinate' },
    tiles: [
      '=.,=..,',
      '..x..=.',
      '=.,,.,=',
      'x.=.=..',
      '=..,x.,',
      '.,=.,=.',
      '=.,=..=',
      '.,..=..'
    ],
    enemies: [
      { t: 'warlord', c: 3, r: 0 },
      { t: 'chaos', c: 1, r: 1 },
      { t: 'chaos', c: 5, r: 1 },
      { t: 'ork', c: 3, r: 2 }
    ],
    rewards: { skulls: 460, crystals: 200, xp: 65 }
  },
  {
    id: 'mirrorhive', name: 'HIVE MIRROR', sub: 'The swarm returns to the undercroft',
    banner: 'banner_hive', objective: { type: 'zone', count: 2 },
    zones: [{ c: 2, r: 4 }, { c: 4, r: 4 }, { c: 3, r: 3 }],
    tiles: [
      '=..x..=',
      '.,w..,.',
      '=..w.x.',
      'x.,=..,',
      '.,=x.w.',
      '=..,=..',
      '.,=.,=.',
      '=..,=..'
    ],
    enemies: [
      { t: 'ork', c: 1, r: 0 },
      { t: 'ork', c: 3, r: 0 },
      { t: 'ork', c: 5, r: 0 },
      { t: 'tyrant', c: 3, r: 1 }
    ],
    rewards: { skulls: 520, crystals: 230, xp: 70 }
  },
  {
    id: 'finalassault', name: 'THE FINAL ASSAULT', sub: 'Both warlords stand in the last battle',
    banner: 'banner_ork', objective: { type: 'assassinate' },
    tiles: [
      '..,=,..',
      '=..w..=',
      '..xw,..',
      '.=w.=.',
      '=..w..x',
      '..,w.,.',
      '=.,b,=.',
      '.,.=,..'
    ],
    enemies: [
      { t: 'warlord', c: 1, r: 0 },
      { t: 'gorgon', c: 5, r: 0 },
      { t: 'chaos', c: 2, r: 1 },
      { t: 'chaos', c: 4, r: 1 },
      { t: 'ork', c: 3, r: 2 }
    ],
    rewards: { skulls: 650, crystals: 300, xp: 90 }
  }
];

function missionById(id) {
  return MISSIONS.find(m => m.id === id) || null;
}

// Level-scaled stat lookup. stat is 'hp' | 'atk'.
function statAt(typeId, level, stat) {
  const t = UNIT_TYPES[typeId];
  const base = t[stat];
  return Math.round(base * (1 + CONFIG.LEVEL_SCALE * (level - 1)));
}

function xpNeeded(level) {
  return CONFIG.XP_BASE * level;
}

// --- gear & shop ----------------------------------------------------------------
// Crate loot: a random gear piece; shards come from duplicates and dailies.

const GEAR = {
  blade: { name: 'AURIC BLADE', slot: 'weapon', rarity: 'Epic', atk: 6 },
  plasma: { name: 'PLASMA CORE', slot: 'weapon', rarity: 'Legendary', atk: 10 },
  carapace: { name: 'CARAPACE PLATE', slot: 'armor', rarity: 'Rare', armor: 3 },
  auramantle: { name: 'AURA MANTLE', slot: 'armor', rarity: 'Epic', armor: 5, hp: 15 },
  stimms: { name: 'BATTLE STIMMS', slot: 'relic', rarity: 'Rare', hp: 25 },
  warpidol: { name: 'WARP IDOL', slot: 'relic', rarity: 'Legendary', atk: 5, hp: 20 }
};

const GEAR_BY_SLOT = { weapon: [], armor: [], relic: [] };
for (const id in GEAR) GEAR_BY_SLOT[GEAR[id].slot].push(id);

const CRATES = [
  { id: 'supply', name: 'SUPPLY CRATE', cur: 'skulls', cost: 400, img: 'crate_common', pool: 6 },
  { id: 'arsenal', name: 'ARSENAL CRATE', cur: 'crystals', cost: 90, img: 'crate_elite', pool: 3 }
];

function gearStats(id) { return GEAR[id] || { name: '?', slot: '?', rarity: 'Common' }; }
function gearPower(id) {
  const g = GEAR[id];
  return (g.atk || 0) + (g.armor || 0) * 2 + (g.hp || 0) * 0.3;
}

// Promotion: star ranks; each star = +10% HP/ATK. Shards buy promotion.
const PROMO_SHARDS = 3;
const MAX_STARS = 3;

// --- story interludes (portrait dialogue cards between battles) -----------------

const STORY = {
  pre: {
    fall: {
      who: 'CASTELLAN VEX',
      lines: [
        'Scouts report a chaos warband massing beyond the causeway.',
        'Muster the company. We break them before they harden.'
      ]
    },
    canyonpass: {
      who: 'SERA VINDICTA',
      lines: [
        'The canyon mouth is a killing ground - every height is ours to give.',
        'Hold it. Six turns. Whatever comes, it comes.'
      ]
    },
    hiveundercroft: {
      who: 'SANCTUM MEDICAE',
      lines: [
        'The warp nodes still hum beneath the hive. The swarm senses it.',
        'Stand on the nodes and the swarm breaks upon us.'
      ]
    }
  },
  post: {
    indomitrus: 'The gate holds. Ork burners scatter into the ash - but raiders never travel far without a warboss behind them.',
    fallofkarn: 'The warband is broken. Their ledger of skulls burns; the causeway is ours.',
    canyonpass: 'Six turns became an eternity - and the canyon mouth stands. Reinforcements arrive: the IRONCLAD DREAD rolls out.',
    ashencauseway: 'The warlord falls on his burning bridge. From his banner-trove we recover the VOIDSTRIKE pattern.',
    hiveundercroft: 'The nodes hold. The hive swarm recoils into the dark - and the field medics earn their stars. SANCTUM MEDICAE joins the company.',
    gorgonwar: 'THE GORGON IS SLAIN. The warp node gutters and dies. Basalt burns no more - the crusade turns home.'
  }
};