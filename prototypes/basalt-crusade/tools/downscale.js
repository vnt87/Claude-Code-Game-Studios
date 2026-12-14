// Downscale generated PNGs for fast loads: sprites/icons/crates to 512 px,
// banners to 768 px. Box-filter resample via pngjs. Originals are kept in
// assets/orig/ on the first run. Usage: node tools/downscale.js
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const assetsDir = path.join(__dirname, '..', 'assets');
const origDir = path.join(assetsDir, 'orig');
if (!fs.existsSync(origDir)) fs.mkdirSync(origDir);

const SMALL = 512, BANNER = 768;

function targetSize(name) {
  if (name.startsWith('banner_') || name.startsWith('bg_')) return BANNER;
  return SMALL;
}

function boxResize(png, t) {
  const w = png.width, h = png.height;
  const scale = Math.min(1, t / Math.max(w, h));
  if (scale >= 1) return png;
  const nw = Math.round(w * scale), nh = Math.round(h * scale);
  const out = new PNG({ width: nw, height: nh });
  const fx = w / nw, fy = h / nh;
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      const y0 = Math.floor(y * fy), y1 = Math.min(h, Math.ceil((y + 1) * fy));
      const x0 = Math.floor(x * fx), x1 = Math.min(w, Math.ceil((x + 1) * fx));
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * w + xx) * 4;
          r += png.data[i]; g += png.data[i + 1]; b += png.data[i + 2];
          a += png.data[i + 3]; n++;
        }
      }
      const o = (y * nw + x) * 4;
      out.data[o] = r / n; out.data[o + 1] = g / n;
      out.data[o + 2] = b / n; out.data[o + 3] = a / n;
    }
  }
  return out;
}

let total = 0;
for (const f of fs.readdirSync(assetsDir)) {
  if (!f.endsWith('.png')) continue;
  const name = f.replace('.png', '');
  const t = targetSize(name);
  const file = path.join(assetsDir, f);
  const png = PNG.sync.read(fs.readFileSync(file));
  if (Math.max(png.width, png.height) <= t) continue;
  // keep the original once
  const origFile = path.join(origDir, f);
  if (!fs.existsSync(origFile)) fs.copyFileSync(file, origFile);
  const small = boxResize(png, t);
  fs.writeFileSync(file, PNG.sync.write(small));
  const kb = Math.round(fs.statSync(file).size / 1024);
  total += kb;
  console.log('downscaled', name, png.width + 'x' + png.height, '->',
    small.width + 'x' + small.height, '(' + kb + ' KB)');
}
console.log(total ? 'done - ' + total + ' KB of downscaled assets' : 'all assets already small');