// Strips the plain background from generated sprites via a border
// flood-fill keyed on the actual border colour (handles off-white too),
// so they sit cleanly on the dark board. Run from the prototype root:
//   node tools/strip-white.js [name ...]
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const assetsDir = path.join(__dirname, '..', 'assets');
// Sprites only - banners and the emblem keep their full backgrounds.
const allTargets = [
  'unit_templar', 'unit_gunner', 'unit_walker',
  'unit_dread', 'unit_sniper', 'unit_medic', 'unit_storm',
  'enemy_ork', 'enemy_chaos', 'enemy_tyrant',
  'enemy_warlord', 'enemy_gorgon',
  'crate_common', 'crate_elite',
  'icon_weapon', 'icon_armor', 'icon_trinket', 'icon_shard',
  'icon_energy', 'icon_crown',
  'ui_panel', 'ui_panel_sel', 'ui_ribbon_blue', 'ui_ribbon_red',
  'ui_button', 'ui_chip', 'ui_medallion', 'ui_star_gold', 'ui_star_empty',
  'ui_divider', 'ui_title', 'ui_endturn', 'ui_ability'
];
const targets = process.argv.length > 2 ? process.argv.slice(2) : allTargets;
const TOLERANCE = 70; // max RGB distance from the border colour

for (const name of targets) {
  const file = path.join(assetsDir, name + '.png');
  if (!fs.existsSync(file)) { console.log('missing', name); continue; }
  const png = PNG.sync.read(fs.readFileSync(file));
  const w = png.width, h = png.height, data = png.data;

  const borderIdx = [];
  for (let x = 0; x < w; x++) { borderIdx.push(x); borderIdx.push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { borderIdx.push(y * w); borderIdx.push(y * w + w - 1); }

  // if most of the border is already transparent the image was processed
  let transparent = 0;
  for (const i of borderIdx) if (data[i * 4 + 3] < 30) transparent++;
  if (transparent / borderIdx.length > 0.9) {
    console.log('skip (already transparent)', name);
    continue;
  }

  // average colour of opaque border pixels
  let cr = 0, cg = 0, cb = 0, cn = 0;
  for (const i of borderIdx) {
    if (data[i * 4 + 3] < 30) continue;
    cr += data[i * 4]; cg += data[i * 4 + 1]; cb += data[i * 4 + 2]; cn++;
  }
  cr /= cn; cg /= cn; cb /= cn;

  const nearBg = (i) => {
    if (data[i * 4 + 3] < 30) return true;
    const dr = data[i * 4] - cr, dg = data[i * 4 + 1] - cg, db = data[i * 4 + 2] - cb;
    return Math.sqrt(dr * dr + dg * dg + db * db) < TOLERANCE;
  };
  const visited = new Uint8Array(w * h);
  const stack = [];
  const push = (i) => { if (!visited[i] && nearBg(i)) { visited[i] = 1; stack.push(i); } };
  for (const i of borderIdx) push(i);
  while (stack.length) {
    const i = stack.pop();
    data[i * 4 + 3] = 0;
    const x = i % w, y = (i / w) | 0;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  fs.writeFileSync(file, PNG.sync.write(png));
  console.log('stripped', name);
}
console.log('done');