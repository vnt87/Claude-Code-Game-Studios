// ---------------------------------------------------------------------------
// Basalt Crusade - all tuning values live here (prototype convention:
// one-shots keep their tunables in config.js, seeded randomness included).
// ---------------------------------------------------------------------------
const CONFIG = {
  WIDTH: 540,
  HEIGHT: 960,

  HEX_SIZE: 36,          // hex circumradius in px
  BOARD_COLS: 7,
  BOARD_ROWS: 8,
  BOARD_TOP: 185,        // y of the board's top edge

  SEED: 20261213,        // battle randomness seed (deterministic per mission)

  MOVE_STEP_MS: 120,     // per hex while a unit walks
  ATTACK_LUNGE_MS: 260,
  ENEMY_ACTION_MS: 560,  // pause between enemy AI actions
  FLOATER_MS: 900,

  LEVEL_SCALE: 0.08,     // +8% HP / ATK per level
  XP_BASE: 100,          // xp needed for level L = XP_BASE * L
  UPGRADE_COST: 150,     // skulls per roster level-up

  ENERGY_MAX: 100,
  ENERGY_COST: 10,       // per battle
  ENERGY_REGEN_MS: 30000, // +1 energy every 30 s (also offline)

  SAVE_KEY: 'basalt-crusade-save-v1',

  COLORS: {
    bgTop:      '#0d2138',
    bgBottom:   '#050c18',
    panel:      '#0e2440',
    panelLight: '#16345c',
    gold:       '#f2c14e',
    goldLight:  '#ffe08a',
    goldDark:   '#8a6a1f',
    text:       '#eef4ff',
    textDim:    '#9fb3d1',
    green:      '#5ad45f',
    greenDark:  '#1d7a34',
    red:        '#e04545',
    cyan:       '#4fc3f7',
    purple:     '#b06ae0',
    orange:     '#f0913a',
    hpPlayer:   '#5ad45f',
    hpEnemy:    '#e04545',
    selectRing: '#57d364',
    moveZone:   'rgba(79,195,247,0.42)',
    attackZone: 'rgba(224,69,69,0.42)',
    shadow:     'rgba(0,0,0,0.45)'
  },

  RARITY_COLORS: { Common: '#8fa3b8', Rare: '#4fc3f7', Epic: '#b06ae0', Legendary: '#f2c14e' },

  FX: {
    MAX_PARTS: 420,
    HIT_STOP: 0.045,        // seconds frozen on a hit connecting
    HIT_STOP_BOSS: 0.09
  },

  AUDIO: {
    MASTER: 0.9
  }
};