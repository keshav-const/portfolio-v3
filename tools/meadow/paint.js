// Procedural "matte painting" of a summer meadow, in depth layers.
// Runs in a browser page: paint({W,H,mode,portrait}) -> {sky, far, mid, fore} canvases.

function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// classic 2D Perlin noise
const P = new Uint8Array(512);
(() => { const r = mulberry(7); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; })();
const G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
function perlin(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const X = xi & 255, Y = yi & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const g = (h, dx, dy) => { const q = G[h & 7]; return q[0] * dx + q[1] * dy; };
  const aa = P[P[X] + Y], ab = P[P[X] + Y + 1], ba = P[P[X + 1] + Y], bb = P[P[X + 1] + Y + 1];
  const x1 = g(aa, xf, yf) + u * (g(ba, xf - 1, yf) - g(aa, xf, yf));
  const x2 = g(ab, xf, yf - 1) + u * (g(bb, xf - 1, yf - 1) - g(ab, xf, yf - 1));
  return x1 + v * (x2 - x1);
}
function fbm(x, y, oct = 5, lac = 2.03, gain = 0.5) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * perlin(x * f, y * f); f *= lac; a *= gain; }
  return s;
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mixc = (c1, c2, t) => [mix(c1[0], c2[0], t), mix(c1[1], c2[1], t), mix(c1[2], c2[2], t)];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

const PAL = {
  day: {
    zenith: '#2f6fb8', mid: '#6fa6d6', horizon: '#d6e6ec', sun: '#fffbe8', sunGlow: [255, 246, 214],
    cloudLit: '#ffffff', cloudShade: '#9fadc0', cloudBase: '#b4bfcc', cloudWarm: [255, 248, 236],
    haze: '#c9dbe2', ridge: '#7f9cb2',
    farHill: '#6f9a74', forestFar: '#3f6a4c',
    grassA: '#7aa83f', grassB: '#4f8a2e', grassC: '#a6b84f', dry: '#b9b45c',
    leafDark: '#1f3d1c', leafMid: '#3f6b2a', leafLit: '#8fb64a', trunk: '#4a3a2c',
    bladeDark: '#2c5a1d', blade: '#4f8a2b', bladeLit: '#8dbb45', bladeDry: '#b7b062',
    flowerW: '#f7f5ec', flowerY: '#f3cf3a', poppy: '#d8452e',
    sunX: 0.79, sunY: 0.17, light: 1, stars: 0, flies: 0, cloudAmb: 0.42, cloudK: 0.75, cloudThin: 0.12,
  },
  dusk: {
    zenith: '#101c33', mid: '#2e4566', horizon: '#f0a964', sun: '#ffe1a6', sunGlow: [255, 196, 120],
    cloudLit: '#ffc08c', cloudShade: '#2f3a52', cloudBase: '#7a5a5a', cloudWarm: [255, 178, 112],
    haze: '#c99272', ridge: '#4b5770',
    farHill: '#3d5146', forestFar: '#25362c',
    grassA: '#34502a', grassB: '#22381c', grassC: '#4a5630', dry: '#5a5432',
    leafDark: '#0f1c12', leafMid: '#1f3420', leafLit: '#6b6a34', trunk: '#241c16',
    bladeDark: '#0e1b10', blade: '#183018', bladeLit: '#46552a', bladeDry: '#4f4a2c',
    flowerW: '#c9c1ae', flowerY: '#c9a34a', poppy: '#8f3426',
    sunX: 0.55, sunY: 0.585, light: 0.55, stars: 220, flies: 70, cloudAmb: 0.08, cloudK: 0.9, cloudThin: 0.55,
  },
};

function canvas(W, H) { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }

// ---------- sky and clouds ----------
function paintSky(W, H, p, L) {
  const c = canvas(W, H), x = c.getContext('2d');
  const img = x.createImageData(W, H), d = img.data;
  const zen = hex(p.zenith), mid = hex(p.mid), hor = hex(p.horizon);
  const sx = p.sunX * W, sy = p.sunY * H, diag = Math.hypot(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / (H * L.hz);
    const base = v < 0.55 ? mixc(zen, mid, sstep(0, 0.55, v)) : mixc(mid, hor, sstep(0.55, 1.02, v));
    for (let x0 = 0; x0 < W; x0++) {
      const r = Math.hypot(x0 - sx, y - sy) / diag;
      const glow = Math.exp(-r * 9) * 0.55 + Math.exp(-r * 40) * 0.5;
      const c2 = mixc(base, p.sunGlow, clamp(glow));
      const i = (y * W + x0) * 4;
      // a little film grain so the gradient never bands
      const g = (Math.random() - 0.5) * 3;
      d[i] = c2[0] + g; d[i + 1] = c2[1] + g; d[i + 2] = c2[2] + g; d[i + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  // stars at dusk
  const r = mulberry(3);
  for (let i = 0; i < p.stars; i++) {
    const X = r() * W, Y = Math.pow(r(), 1.6) * H * L.hz * 0.6;
    x.fillStyle = `rgba(255,250,240,${(0.2 + r() * 0.7) * (1 - Y / (H * L.hz * 0.62))})`;
    x.beginPath(); x.arc(X, Y, (0.6 + r() * 1.3) * L.k, 0, 7); x.fill();
  }
  // the sun disc
  const sr = (p === PAL.day ? 46 : 70) * L.k;
  const sg = x.createRadialGradient(sx, sy, 0, sx, sy, sr * 1.15);
  sg.addColorStop(0, p.sun); sg.addColorStop(0.85, p.sun); sg.addColorStop(1, 'rgba(255,240,200,0)');
  x.fillStyle = sg; x.beginPath(); x.arc(sx, sy, sr * 1.15, 0, 7); x.fill();
  paintClouds(x, W, H, p, L);
  return c;
}

function paintClouds(ctx, W, H, p, L) {
  const w = Math.ceil(W / 2), h = Math.ceil(H / 2);
  const c = canvas(w, h), x = c.getContext('2d');
  const img = x.createImageData(w, h), d = img.data;
  const lit = hex(p.cloudLit), shade = hex(p.cloudShade), base = hex(p.cloudBase);
  const sun = [p.sunX * w, p.sunY * h];
  const S = 1 / L.k;
  // each cloud is a cluster of round puffs over a flat base, then eroded by noise
  const rnd = mulberry(L.cloudSeed);
  const clouds = [];
  for (const spec of L.cumulus) {
    const [cx, by, cw, ch] = [spec[0] * w, spec[1] * h, spec[2] * w, spec[3] * h];
    const puffs = [];
    const n = 10 + Math.floor(cw / (w * 0.012));
    for (let i = 0; i < n; i++) {
      const t = rnd();
      const px = cx + (t - 0.5) * cw;
      const env = Math.sin(Math.PI * t); // tallest in the middle
      const r = ch * (0.25 + 0.55 * env * (0.6 + rnd() * 0.6));
      puffs.push({ x: px, y: by - r * (0.55 + rnd() * 0.5) - ch * 0.35 * env * rnd(), r });
    }
    // a second tier of smaller puffs on top for the cauliflower look
    for (let i = 0; i < n; i++) {
      const q = puffs[Math.floor(rnd() * puffs.length)];
      const a = -Math.PI * (0.15 + rnd() * 0.7);
      puffs.push({ x: q.x + Math.cos(a) * q.r * 0.75, y: q.y + Math.sin(a) * q.r * 0.75, r: q.r * (0.35 + rnd() * 0.3) });
    }
    let top = by; for (const q of puffs) top = Math.min(top, q.y - q.r);
    clouds.push({ puffs, by, bx0: cx - cw * 0.75, bx1: cx + cw * 0.75, top, op: spec[4] ?? 1 });
  }
  // envelope: 0 outside, 1 at a puff's centre; returns the value and the puff giving it (for the normal)
  function env(px, py, cl) {
    let sum = 0;
    for (const q of cl.puffs) {
      const dx = px - q.x, dy = py - q.y, r2 = q.r * q.r, d2 = dx * dx + dy * dy;
      if (d2 >= r2) continue;
      const v = 1 - d2 / r2;
      sum += v * v;
    }
    const best = 1 - Math.exp(-sum * 1.6), bp = null;
    // flat base, slightly ragged
    const cut = sstep(0, h * 0.012, cl.by - py + perlin(px * S * 0.03, 5) * h * 0.006);
    return [best * cut, bp];
  }
  for (const cl of clouds) {
    const y0 = Math.max(0, Math.floor(cl.top)), y1 = Math.min(h, Math.ceil(cl.by + 2));
    const x0 = Math.max(0, Math.floor(cl.bx0)), x1 = Math.min(w, Math.ceil(cl.bx1));
    for (let y = y0; y < y1; y++) for (let X = x0; X < x1; X++) {
      const [E] = env(X, y, cl);
      if (E <= 0.01) continue;
      // domain-warped noise erodes the edges into wisps
      const wx = fbm(X * S * 0.01, y * S * 0.01, 3) * 18;
      const n = fbm((X + wx) * S * 0.012, (y + wx) * S * 0.016, 6);
      const D = E * 1.1 + n * 0.8 - 0.36;
      if (D <= 0) continue;
      // sphere normal of the puff, roughened by the noise gradient
      // normal of the smooth envelope
      const e = 3;
      const nx = -(env(X + e, y, cl)[0] - env(X - e, y, cl)[0]) * 5, ny = -(env(X, y + e, cl)[0] - env(X, y - e, cl)[0]) * 5;
      const nz = 1;
      const gx = fbm((X + 2 + wx) * S * 0.012, (y + wx) * S * 0.016, 4) - fbm((X - 2 + wx) * S * 0.012, (y + wx) * S * 0.016, 4);
      const gy = fbm((X + wx) * S * 0.012, (y + 2 + wx) * S * 0.016, 4) - fbm((X + wx) * S * 0.012, (y - 2 + wx) * S * 0.016, 4);
      let Nx = nx - gx * 2.5, Ny = ny - gy * 2.5, Nz = nz + 0.3;
      const nl = Math.hypot(Nx, Ny, Nz); Nx /= nl; Ny /= nl; Nz /= nl;
      const lx = sun[0] - X, ly = sun[1] - y, ll = Math.hypot(lx, ly, w * 0.25);
      const lam = clamp((Nx * lx + Ny * ly + Nz * w * 0.25) / ll);
      // underside darkening and thin-edge brightening (light passes through thin cloud)
      const under = sstep(cl.top, cl.by, y);
      const thin = 1 - sstep(0, 0.35, D);
      let T = clamp(p.cloudAmb + p.cloudK * lam - under * 0.4 + thin * p.cloudThin);
      let col = mixc(shade, lit, T);
      col = mixc(col, base, under * under * 0.35);
      const rim = Math.exp(-Math.hypot(X - sun[0], y - sun[1]) / (w * 0.25));
      col = mixc(col, p.cloudWarm, clamp(rim * thin * 1.2 + rim * 0.25));
      const a = sstep(0, 0.4, D) * cl.op;
      const i = (y * w + X) * 4;
      const ao = d[i + 3] / 255;
      // over-composite onto clouds already drawn (farther ones first)
      const oa = a + ao * (1 - a);
      if (oa <= 0) continue;
      for (let k = 0; k < 3; k++) d[i + k] = (col[k] * a + d[i + k] * ao * (1 - a)) / oa;
      d[i + 3] = oa * 255;
    }
  }
  // thin high cirrus, very faint
  for (let y = 0; y < h * 0.4; y++) for (let X = 0; X < w; X++) {
    const n = fbm(X * S * 0.0025 + 50, y * S * 0.02, 5);
    const a = clamp((n - 0.12) * 2.2) * 0.22 * (1 - y / (h * 0.4)) * L.cirrus(X / w);
    if (a <= 0.01) continue;
    const i = (y * w + X) * 4, ao = d[i + 3] / 255, oa = a + ao * (1 - a);
    for (let k = 0; k < 3; k++) d[i + k] = (lit[k] * a + d[i + k] * ao * (1 - a)) / oa;
    d[i + 3] = oa * 255;
  }
  x.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, 0, 0, W, H);
}

// ---------- terrain ----------
// a band of land whose top edge is ridge(x); textured per pixel, with aerial haze
function paintLand(ctx, W, H, ridge, opt) {
  const K = window.__K; const { colA, colB, colC, haze, hazeAmt, tex, light, seed, bottom = H, stripes = 0 } = opt;
  let top = H; for (let x = 0; x < W; x += 4) top = Math.min(top, ridge(x));
  top = Math.max(0, Math.floor(top) - 2);
  const hh = bottom - top;
  const img = ctx.getImageData(0, top, W, hh), d = img.data;
  const A = hex(colA), B = hex(colB), C = hex(colC), Hz = hex(haze);
  const S = 0.5 / K;
  for (let x = 0; x < W; x++) {
    const ry = ridge(x);
    const slope = (ridge(x + 2) - ridge(x - 2)) / 4; // >0: ground falls to the right
    for (let y = Math.max(top, Math.floor(ry)); y < bottom; y++) {
      const cov = clamp(y - ry + 1);
      if (cov <= 0) continue;
      const depth = clamp((y - ry) / (H * 0.25));
      // field patches, then grass grain stretched vertically like blades
      const patch = fbm(x * S * 0.004 + seed, y * S * 0.012, 4);
      const grain = perlin(x * S * tex, y * S * tex * 0.45) * 0.35 + perlin(x * S * tex * 3.1, y * S * tex * 1.2) * 0.3;
      let col = mixc(A, B, clamp(0.5 + patch * 1.4));
      col = mixc(col, C, clamp(fbm(x * S * 0.0025 + 40 + seed, y * S * 0.006, 3) * 1.6));
      // light: brighter where the hill faces the sun (to the right), darker in hollows
      const bump = fbm(x * S * 0.006 + seed * 3, y * S * 0.02, 3);
      let lum = 1 + (-slope * 0.9 + bump * 0.6) * light + grain * 0.2;
      lum *= mix(1.04, 0.9, depth * 0.5);
      col = [col[0] * lum, col[1] * lum, col[2] * lum];
      if (stripes) col = mixc(col, mixc(col, [255, 255, 230], 0.08), (Math.sin((x * 0.6 + y * 3.2) * S * stripes) > 0.6 ? 0.5 : 0) * (1 - depth));
      // aerial perspective: farther (nearer the ridge line) is hazier
      col = mixc(col, Hz, clamp(hazeAmt * (1 - depth * 0.6)));
      const i = ((y - top) * W + x) * 4;
      const a = cov;
      // composite over whatever is already there
      if (d[i + 3] === 0) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a * 255; }
      else { d[i] = mix(d[i], col[0], a); d[i + 1] = mix(d[i + 1], col[1], a); d[i + 2] = mix(d[i + 2], col[2], a); d[i + 3] = Math.max(d[i + 3], a * 255); }
    }
  }
  ctx.putImageData(img, 0, top);
}

function ridgeFn(W, H, base, amp, freq, seed, rough = 0.25) {
  const span = 2400 * window.__K; // the landscape design width, so hills keep their size in portrait
  return (x) => {
    const u = x / span;
    return H * (base + amp * fbm(u * freq + seed, seed * 0.37, 5) + amp * rough * perlin(u * freq * 9 + seed, 1.7));
  };
}

// ---------- trees ----------
function tree(ctx, x, yG, size, p, rnd, opt = {}) {
  const { haze = 0, hazeCol = p.haze, clumps = 1, shape = 'oak', shadow = true } = opt;
  const sunDir = [0.62, -0.55, 0.56]; // light from the upper right, a bit in front
  const hz = hex(hazeCol);
  const tint = (c) => mixc(hex(c), hz, haze);
  const sun = p.light;
  // ground shadow, away from the sun
  if (shadow) {
    ctx.save(); ctx.filter = `blur(${Math.max(1, size * 0.06)}px)`;
    ctx.fillStyle = `rgba(10,30,10,${0.28 * (1 - haze) * sun})`;
    ctx.beginPath(); ctx.ellipse(x - size * 0.3, yG + size * 0.02, size * 0.75, size * 0.11, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  const th = size * (shape === 'poplar' ? 0.3 : shape === 'hedge' ? 0.18 : 0.5), tw = size * 0.075;
  // trunk with a slight lean
  const tg = ctx.createLinearGradient(x - tw, 0, x + tw, 0);
  tg.addColorStop(0, rgb(tint(p.trunk).map((c) => c * 0.55))); tg.addColorStop(0.7, rgb(tint(p.trunk))); tg.addColorStop(1, rgb(tint(p.trunk).map((c) => c * 1.35)));
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(x - tw, yG); ctx.quadraticCurveTo(x - tw * 0.6, yG - th * 0.5, x - tw * 0.35, yG - th * 1.1);
  ctx.lineTo(x + tw * 0.35, yG - th * 1.1); ctx.quadraticCurveTo(x + tw * 0.6, yG - th * 0.5, x + tw, yG); ctx.fill();
  // canopy volume
  const cy = yG - th - size * (shape === 'poplar' ? 0.55 : 0.32);
  const sph = [];
  const n = shape === 'poplar' ? 5 : 6 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    if (shape === 'poplar') sph.push({ x: x + (rnd() - 0.5) * size * 0.12, y: cy - (i / n) * size * 0.9 + size * 0.3, r: size * (0.2 + 0.08 * Math.sin((i / n) * Math.PI)) });
    else {
      const a = (i / n) * Math.PI * 2 + rnd();
      sph.push({ x: x + Math.cos(a) * size * 0.34 * (0.6 + rnd() * 0.5), y: cy + Math.sin(a) * size * 0.2 - size * 0.05, r: size * (0.24 + rnd() * 0.12) });
    }
  }
  if (shape !== 'poplar') sph.push({ x, y: cy - size * 0.12, r: size * 0.36 });
  // main limbs reaching into the crown
  if (shape !== 'hedge') {
    ctx.strokeStyle = rgb(tint(p.trunk)); ctx.lineCap = 'round';
    for (const s of sph) {
      ctx.lineWidth = Math.max(1, tw * 0.55);
      ctx.beginPath(); ctx.moveTo(x, yG - th * 0.95);
      ctx.quadraticCurveTo(x + (s.x - x) * 0.3, yG - th - (yG - th - s.y) * 0.2, s.x, s.y + s.r * 0.2); ctx.stroke();
    }
  }
  // dark core so gaps between clumps read as depth, not sky
  ctx.fillStyle = rgb(tint(p.leafDark));
  for (const s of sph) { ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.72, 0, 7); ctx.fill(); }
  // leaf clumps, lit by their position on the canopy sphere; gaps near the edge break the silhouette
  const N = Math.min(40000, Math.floor(160 + size * size * 0.42 * clumps));
  const pts = [];
  const gseed = rnd() * 100;
  for (let i = 0; i < N; i++) {
    const s = sph[Math.floor(rnd() * sph.length)];
    const a = rnd() * Math.PI * 2, rr = Math.pow(rnd(), 0.35) * 1.02;
    const nx = Math.cos(a) * rr, ny = Math.sin(a) * rr * 0.92, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const X = s.x + nx * s.r, Y = s.y + ny * s.r;
    // carve holes and lobes into the outer layer
    if (rr > 0.7 && perlin(X / size * 5 + gseed, Y / size * 5) > 0.12) continue;
    // normal of the whole crown (an ellipsoid round the canopy centre), blended with the lobe's own
    const gx = (X - x) / (size * 0.62), gy = (Y - (cy - size * 0.08)) / (size * 0.48);
    const gz = Math.sqrt(Math.max(0, 1 - gx * gx - gy * gy));
    const bx = gx * 0.7 + nx * 0.3, by = gy * 0.7 + ny * 0.3, bz = gz * 0.7 + nz * 0.3, bl = Math.hypot(bx, by, bz) || 1;
    pts.push({ x: X, y: Y, nx: bx / bl, ny: by / bl, nz: bz / bl });
  }
  pts.sort((a, b) => a.nz - b.nz);
  const dark = tint(p.leafDark), mid = tint(p.leafMid), lit = tint(p.leafLit);
  const shadeOf = (l) => (l < 0.5 ? mixc(dark, mid, l * 2) : mixc(mid, lit, (l - 0.5) * 2));
  for (const q of pts) {
    let l = clamp(q.nx * sunDir[0] + q.ny * sunDir[1] + q.nz * sunDir[2]);
    l = l * sun + (1 - sun) * 0.2;
    const occl = 0.5 + 0.5 * q.nz;
    const v = 0.85 + rnd() * 0.3;
    const r = size * (0.007 + rnd() * 0.012) + 0.6;
    // each clump: a shadowed body, then a smaller lit top towards the sun
    ctx.fillStyle = rgb(shadeOf(l * 0.55).map((c) => c * occl * v));
    ctx.beginPath(); ctx.ellipse(q.x, q.y, r * 1.6, r * 0.9, rnd() * 3, 0, 7); ctx.fill();
    ctx.fillStyle = rgb(shadeOf(clamp(l * 1.1)).map((c) => c * occl * v));
    ctx.beginPath(); ctx.ellipse(q.x + r * 0.3, q.y - r * 0.35, r * 0.85, r * 0.6, rnd() * 3, 0, 7); ctx.fill();
  }
}

function hedge(ctx, ridge, x0, x1, yOff, size, p, rnd, haze) {
  for (let x = x0; x < x1; x += size * (0.22 + rnd() * 0.3)) {
    if (rnd() < 0.08) { x += size * 1.5; continue; }
    const s = size * (0.45 + rnd() * 0.9);
    tree(ctx, x, ridge(x) + yOff, s, p, rnd, { haze, clumps: 0.8, shadow: false, shape: rnd() < 0.1 ? 'poplar' : 'hedge' });
  }
}

// ---------- grass and flowers ----------
function blade(ctx, x, y, h, w, lean, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w * 0.2 + lean * 0.35, y - h * 0.55, x + lean, y - h);
  ctx.quadraticCurveTo(x + w * 0.25 + lean * 0.35, y - h * 0.5, x + w / 2, y);
  ctx.fill();
}
function daisy(ctx, x, y, r, p, rnd, tiltY) {
  ctx.fillStyle = p.flowerW;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rnd() * 0.2;
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55 * tiltY, r * 0.5, r * 0.16, a, 0, 7); ctx.fill();
  }
  ctx.fillStyle = p.flowerY; ctx.beginPath(); ctx.ellipse(x, y, r * 0.28, r * 0.28 * tiltY + r * 0.05, 0, 0, 7); ctx.fill();
}
function cup(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(x + r * 0.25, y - r * 0.25, r * 0.35, r * 0.25, 0, 0, 7); ctx.fill();
}

function meadowRows(ctx, W, H, yFrom, yTo, p, rnd, opt) {
  const { density, hMin, hMax, flowers = 0.02, k } = opt;
  const rows = 26;
  const bD = hex(p.bladeDark), bM = hex(p.blade), bL = hex(p.bladeLit), bY = hex(p.bladeDry);
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1);
    const y = mix(yFrom, yTo, Math.pow(t, 0.8));
    const scale = mix(0.25, 1, Math.pow(t, 1.3));
    const n = Math.floor(density * W / 100 * (1.2 - t * 0.5));
    for (let i = 0; i < n; i++) {
      const x = rnd() * W, yy = y + (rnd() - 0.5) * 24 * k * scale;
      const h = mix(hMin, hMax, rnd()) * scale * k;
      const l = rnd();
      let c = l < 0.35 ? mixc(bD, bM, l / 0.35) : mixc(bM, bL, (l - 0.35) / 0.65);
      if (rnd() < 0.12) c = mixc(c, bY, 0.6);
      c = c.map((v) => v * mix(0.8, 1.05, p.light));
      blade(ctx, x, yy, h, mix(2.5, 7, rnd()) * scale * k, (rnd() - 0.4) * h * 0.35, rgb(c));
      if (rnd() < 0.014) {
        // a grass stalk with a seed head, catching the light
        const sh = h * mix(1.3, 1.9, rnd()), lean = (rnd() - 0.3) * sh * 0.2;
        ctx.strokeStyle = rgb(mixc(c, bY, 0.5)); ctx.lineWidth = Math.max(0.6, 1.2 * scale * k);
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + lean * 0.3, yy - sh * 0.6, x + lean, yy - sh); ctx.stroke();
        ctx.fillStyle = rgb(mixc(bY, [255, 245, 200], 0.3 * p.light));
        ctx.beginPath(); ctx.ellipse(x + lean, yy - sh - 6 * scale * k, 2.2 * scale * k, 9 * scale * k, lean / sh, 0, 7); ctx.fill();
      }
      if (rnd() < flowers) {
        const fy = yy - h * mix(0.55, 1, rnd()), fr = mix(5, 9, rnd()) * scale * k;
        const f = rnd();
        if (f < 0.55) daisy(ctx, x + (rnd() - 0.5) * 10 * k, fy, fr, p, rnd, mix(0.45, 0.9, rnd()));
        else if (f < 0.9) cup(ctx, x, fy, fr * 0.45, p.flowerY);
        else cup(ctx, x, fy, fr * 0.6, p.poppy);
      }
    }
  }
}

// ---------- the scene ----------
function paint({ W, H, mode, portrait }) {
  const p = PAL[mode];
  const k = portrait ? W / 1200 : W / 2400;
  const L = {
    k, hz: portrait ? 0.64 : 0.6, cloudSeed: portrait ? 5 : 11,
    // [centre x, base y, width, height, opacity], fractions of the frame; kept off the text on the left
    cumulus: portrait
      ? [[0.75, 0.6, 0.7, 0.16], [0.15, 0.585, 0.45, 0.07, 0.9], [0.82, 0.33, 0.4, 0.07], [0.6, 0.16, 0.32, 0.045, 0.85]]
      : [[0.88, 0.575, 0.36, 0.15], [0.62, 0.572, 0.2, 0.08], [0.36, 0.585, 0.26, 0.06, 0.9], [0.08, 0.59, 0.18, 0.05, 0.85], [0.72, 0.3, 0.16, 0.06, 0.9], [0.95, 0.16, 0.14, 0.05, 0.85]],
    cirrus: (u) => sstep(0.35, 0.8, u),
    clouds: portrait
      ? [
          { base: 0.6, height: 0.22, sx: 0.0042, sy: 0.009, thr: 0.12, seed: 2.2, mask: (u) => sstep(0.0, 0.2, u) * 0.9 + 0.1 },
          { base: 0.3, height: 0.12, sx: 0.006, sy: 0.012, thr: 0.18, seed: 5.1, mask: (u) => sstep(0.45, 0.8, u) },
          { base: 0.12, height: 0.07, sx: 0.006, sy: 0.016, thr: 0.2, seed: 8.4, mask: (u) => sstep(0.5, 0.9, u) },
        ]
      : [
          { base: 0.575, height: 0.3, sx: 0.0034, sy: 0.007, thr: 0.1, seed: 2.2, mask: (u) => sstep(0.42, 0.75, u) * 0.85 + sstep(0.0, 0.2, 1 - u) * 0.0 + 0.15 * sstep(0.1, 0.4, u) },
          { base: 0.36, height: 0.11, sx: 0.005, sy: 0.011, thr: 0.17, seed: 5.1, mask: (u) => sstep(0.5, 0.72, u) },
          { base: 0.2, height: 0.08, sx: 0.0055, sy: 0.013, thr: 0.19, seed: 8.4, mask: (u) => sstep(0.55, 0.85, u) * (1 - sstep(0.93, 1.0, u)) + (1 - sstep(0.05, 0.16, u)) * 0.8 },
        ],
  };
  const rnd = mulberry(portrait ? 99 : 21);
  window.__K = k;

  const sky = paintSky(W, H, p, L);

  // far: a blue ridge, then far hills with forest belts
  const far = canvas(W, H), fx = far.getContext('2d');
  const ridgeBlue = ridgeFn(W, H, L.hz - 0.035, 0.05, 2.2, 1.3, 0.35);
  paintLand(fx, W, H, ridgeBlue, { colA: p.ridge, colB: p.ridge, colC: p.ridge, haze: p.haze, hazeAmt: 0.45, tex: 0.02, light: 0.25, seed: 1, bottom: Math.floor(H * (L.hz + 0.12)) });
  const farHills = ridgeFn(W, H, L.hz + 0.005, 0.03, 3.1, 4.7, 0.3);
  paintLand(fx, W, H, farHills, { colA: p.farHill, colB: p.forestFar, colC: p.grassC, haze: p.haze, hazeAmt: 0.42, tex: 0.04, light: 0.5, seed: 3, bottom: Math.floor(H * (L.hz + 0.16)) });
  hedge(fx, farHills, 0, W, 4 * k, 26 * k, p, rnd, 0.42);

  // mid: rolling meadow hills, hedgerows and big trees
  const mid = canvas(W, H), mx = mid.getContext('2d');
  const hill2 = ridgeFn(W, H, L.hz + 0.06, 0.045, 1.6, 9.2, 0.2);
  paintLand(mx, W, H, hill2, { colA: p.grassA, colB: p.grassB, colC: p.grassC, haze: p.haze, hazeAmt: 0.12, tex: 0.07, light: 0.9, seed: 5, stripes: 0 });
  hedge(mx, hill2, W * (portrait ? 0.0 : 0.02), W * (portrait ? 0.35 : 0.3), 6 * k, 46 * k, p, rnd, 0.2);
  hedge(mx, hill2, W * (portrait ? 0.62 : 0.55), W * (portrait ? 1.02 : 0.74), 6 * k, 40 * k, p, rnd, 0.22);
  const hill3 = ridgeFn(W, H, L.hz + 0.15, 0.035, 1.2, 12.6, 0.18);
  paintLand(mx, W, H, hill3, { colA: p.grassA, colB: p.grassB, colC: p.dry, haze: p.haze, hazeAmt: 0.04, tex: 0.11, light: 1.2, seed: 7 });
  // the big oak on the right, and a smaller one behind it
  const bx = W * (portrait ? 0.74 : 0.8);
  tree(mx, bx + 170 * k, hill2(bx + 170 * k) + 18 * k, 120 * k, p, rnd, { haze: 0.14 });
  tree(mx, bx, hill3(bx) + 30 * k, 300 * k, p, rnd, { haze: 0.02, clumps: 1.2 });
  tree(mx, W * (portrait ? 0.12 : 0.1), hill3(W * 0.1) + 20 * k, 150 * k, p, rnd, { haze: 0.05 });
  // a meadow of distant flowers on the near hill
  const fr = mulberry(31);
  for (let i = 0; i < 2600 * (W / 2400); i++) {
    const x = fr() * W, y0 = hill3(x) + 10 * k, y = y0 + Math.pow(fr(), 0.7) * (H - y0);
    const s = mix(1, 3.2, (y - y0) / (H - y0 + 1)) * k;
    mx.fillStyle = fr() < 0.6 ? p.flowerW : fr() < 0.85 ? p.flowerY : p.poppy;
    mx.globalAlpha = 0.85;
    mx.beginPath(); mx.ellipse(x, y, s, s * 0.6, 0, 0, 7); mx.fill();
  }
  mx.globalAlpha = 1;

  // fore: tall grass and flowers, the nearest rows out of focus
  const fore = canvas(W, H), gx = fore.getContext('2d');
  const yStart = H * (portrait ? 0.82 : 0.8);
  gx.fillStyle = rgb(hex(p.bladeDark));
  const groundTop = (x) => yStart + 40 * k + 12 * k * perlin(x / W * 8, 2.2);
  gx.beginPath(); gx.moveTo(0, H); for (let x = 0; x <= W; x += 8) gx.lineTo(x, groundTop(x)); gx.lineTo(W, H); gx.fill();
  meadowRows(gx, W, H, yStart, H * 0.97, p, rnd, { density: 260, hMin: 40, hMax: 120, flowers: 0.025, k });
  const near = canvas(W, H), nx = near.getContext('2d');
  meadowRows(nx, W, H, H * 0.95, H * 1.08, p, rnd, { density: 60, hMin: 120, hMax: 260, flowers: 0.03, k });
  gx.filter = `blur(${Math.round(5 * k)}px)`; gx.drawImage(near, 0, 0); gx.filter = 'none';
  // fireflies at dusk
  const ff = mulberry(41);
  for (let i = 0; i < p.flies; i++) {
    const x = ff() * W, y = H * (L.hz + 0.08 + ff() * (0.95 - L.hz - 0.08)), r = (6 + ff() * 12) * k;
    const g = gx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,240,160,0.95)'); g.addColorStop(0.3, 'rgba(255,214,90,0.4)'); g.addColorStop(1, 'rgba(255,214,90,0)');
    gx.fillStyle = g; gx.beginPath(); gx.arc(x, y, r, 0, 7); gx.fill();
  }
  return { sky, far, mid, fore };
}
window.paint = paint;
