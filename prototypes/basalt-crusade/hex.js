// ---------------------------------------------------------------------------
// Hex grid math: pointy-top hexes, odd-r offset coordinates.
// Also holds the tiny seeded-RNG helper used by battles.
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const Hex = {
  SQRT3: Math.sqrt(3),

  // Neighbour tables [dc, dr] for odd-r offset grids.
  NEIGH_EVEN: [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]],
  NEIGH_ODD:  [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]],

  center(c, r) {
    const s = CONFIG.HEX_SIZE;
    return {
      x: CONFIG.BOARD_X + s * Hex.SQRT3 * (c + 0.5 * (r & 1)),
      y: CONFIG.BOARD_Y + s * 1.5 * r
    };
  },

  corners(c, r) {
    const { x, y } = Hex.center(c, r);
    const s = CONFIG.HEX_SIZE;
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i + 30);
      pts.push({ x: x + s * Math.cos(a), y: y + s * Math.sin(a) });
    }
    return pts;
  },

  neighbors(c, r) {
    const table = (r & 1) ? Hex.NEIGH_ODD : Hex.NEIGH_EVEN;
    const out = [];
    for (const [dc, dr] of table) {
      const nc = c + dc, nr = r + dr;
      if (nc >= 0 && nc < CONFIG.BOARD_COLS && nr >= 0 && nr < CONFIG.BOARD_ROWS) {
        out.push({ c: nc, r: nr });
      }
    }
    return out;
  },

  // Hex distance via cube conversion from odd-r offset.
  dist(c1, r1, c2, r2) {
    const x1 = c1 - (r1 - (r1 & 1)) / 2, z1 = r1, y1 = -x1 - z1;
    const x2 = c2 - (r2 - (r2 & 1)) / 2, z2 = r2, y2 = -x2 - z2;
    return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2));
  },

  key(c, r) { return c + ',' + r; },
  unkey(k) { const p = k.split(','); return { c: +p[0], r: +p[1] }; },

  // Sample hexes along the straight line a->b (cube rounding), endpoints excluded.
  line(a, b) {
    const cube = (p) => {
      const x = p.c - (p.r - (p.r & 1)) / 2;
      return { x: x, y: -x - p.r, z: p.r };
    };
    const A = cube(a), B = cube(b);
    const n = Hex.dist(a.c, a.r, b.c, b.r);
    const out = [];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      let x = A.x + (B.x - A.x) * t;
      let y = A.y + (B.y - A.y) * t;
      let z = A.z + (B.z - A.z) * t;
      let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
      const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
      if (dx > dy && dx > dz) rx = -ry - rz;
      else if (dy > dz) ry = -rx - rz;
      else rz = -rx - ry;
      out.push({ c: rx + (rz - (rz & 1)) / 2, r: rz });
    }
    return out;
  },

  // Brute-force nearest tile (board is tiny, this is plenty fast).
  pick(x, y) {
    let best = null, bestD = Infinity;
    for (let r = 0; r < CONFIG.BOARD_ROWS; r++) {
      for (let c = 0; c < CONFIG.BOARD_COLS; c++) {
        const p = Hex.center(c, r);
        const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < bestD) { bestD = d; best = { c, r }; }
      }
    }
    // only accept clicks reasonably inside the hex
    if (bestD > Math.pow(CONFIG.HEX_SIZE * 1.05, 2)) return null;
    return best;
  },

  // BFS flood of reachable tiles. passable(c,r) -> bool.
  // Returns Map "c,r" -> { d, prev } (includes the start tile).
  reachable(start, passable, moveRange) {
    const seen = new Map();
    seen.set(Hex.key(start.c, start.r), { d: 0, prev: null });
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      const curKey = Hex.key(cur.c, cur.r);
      const d = seen.get(curKey).d;
      if (d >= moveRange) continue;
      for (const n of Hex.neighbors(cur.c, cur.r)) {
        const k = Hex.key(n.c, n.r);
        if (seen.has(k)) continue;
        if (!passable(n.c, n.r)) continue;
        seen.set(k, { d: d + 1, prev: curKey });
        queue.push(n);
      }
    }
    return seen;
  },

  // Reconstruct the tile path from a reachable() map back to start.
  // fromKey may be a "c,r" string or a {c, r} object.
  pathTo(map, fromKey, toKey) {
    const fk = typeof fromKey === 'string' ? Hex.unkey(fromKey) : fromKey;
    const fromK = Hex.key(fk.c, fk.r);
    const path = [];
    let k = toKey;
    while (k) {
      path.unshift(Hex.unkey(k));
      const node = map.get(k);
      k = node ? node.prev : null;
      if (k === fromK) { break; }
    }
    path.unshift({ c: fk.c, r: fk.r });
    // de-dupe (the loop above can leave the start in twice)
    const out = [];
    for (const p of path) {
      if (!out.length || out[out.length - 1].c !== p.c || out[out.length - 1].r !== p.r) out.push(p);
    }
    return out;
  }
};