// node tools/textures/contours.mjs — draws the faint map contour lines behind the page sheets into
// public/textures/contours.svg. The height field is a sum of waves whose periods divide the tile, so the
// tile repeats without a seam. The stroke colour is set in CSS through the mask, so one file serves both themes.
import fs from 'fs';
const W = 900, N = 180, step = W / N, LEVELS = 15;
const waves = [
  [1, 0, 0.0, 1.0], [0, 1, 1.3, 1.0], [1, 1, 2.1, 0.7], [2, -1, 0.4, 0.55], [-1, 2, 3.0, 0.5],
  [3, 1, 1.7, 0.3], [1, -3, 2.6, 0.28], [4, 2, 0.9, 0.16], [-2, 4, 4.1, 0.15], [5, -3, 1.1, 0.08],
];
const f = (x, y) => waves.reduce((s, [a, b, p, k]) => s + k * Math.sin((2 * Math.PI * (a * x + b * y)) / W + p), 0);
const g = [];
let lo = Infinity, hi = -Infinity;
for (let j = 0; j <= N; j++) { g.push([]); for (let i = 0; i <= N; i++) { const v = f(i * step, j * step); g[j].push(v); lo = Math.min(lo, v); hi = Math.max(hi, v); } }
const segs = [];
for (let l = 1; l < LEVELS; l++) {
  const t = lo + ((hi - lo) * l) / LEVELS;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]];
    const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    const pts = [];
    for (let e = 0; e < 4; e++) {
      const a = c[e], b = c[(e + 1) % 4];
      if ((a < t) !== (b < t)) { const k = (t - a) / (b - a); const [x0, y0] = P[e], [x1, y1] = P[(e + 1) % 4]; pts.push([(x0 + (x1 - x0) * k) * step, (y0 + (y1 - y0) * k) * step]); }
    }
    if (pts.length === 2) segs.push(pts);
    else if (pts.length === 4) { segs.push([pts[0], pts[1]]); segs.push([pts[2], pts[3]]); }
  }
}
// chain the little segments into long lines
const key = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
const ends = new Map();
segs.forEach((s, i) => { for (const p of s) { const k = key(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
const used = new Uint8Array(segs.length);
const lines = [];
for (let i = 0; i < segs.length; i++) {
  if (used[i]) continue;
  used[i] = 1; const line = [...segs[i]];
  for (const dir of [1, 0]) {
    for (;;) {
      const tip = dir ? line[line.length - 1] : line[0];
      const nxt = (ends.get(key(tip)) || []).find((n) => !used[n]);
      if (nxt === undefined) break;
      used[nxt] = 1; const s = segs[nxt]; const p = key(s[0]) === key(tip) ? s[1] : s[0];
      if (dir) line.push(p); else line.unshift(p);
    }
  }
  lines.push(line);
}
// thin the points a little (every other point on long lines) and write
const d = lines.map((L) => { const pts = L.filter((_, k) => k % 2 === 0 || k === L.length - 1); return 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L'); }).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}"><path d="${d}" fill="none" stroke="#000" stroke-width="1" stroke-linejoin="round"/></svg>\n`;
fs.mkdirSync('/Users/admin/Downloads/p_v3/public/textures', { recursive: true });
fs.writeFileSync('/Users/admin/Downloads/p_v3/public/textures/contours.svg', svg);
console.log('lines', lines.length, 'bytes', svg.length);
