// node preview.mjs — contact sheet of the candidate crops (day source) for judging
import { createRequire } from 'module';
const require = createRequire('/Users/admin/Downloads/p_v3/package.json');
const sharp = require('sharp');
import { CROPS, SRC_DAY } from './crops.mjs';
const out = process.argv[2];
const src = sharp(SRC_DAY); const { width: W, height: H } = await src.metadata();
const tiles = [];
for (const [page, c] of Object.entries(CROPS)) for (const shape of ['land', 'port']) {
  const r = c[shape]; const left = Math.round(r[0] * W), top = Math.round(r[1] * H), w = Math.round(r[2] * W);
  const h = Math.round(shape === 'land' ? w / 3 : w / 1.1);
  const buf = await sharp(SRC_DAY).extract({ left, top, width: w, height: Math.min(h, H - top) }).resize(shape === 'land' ? 900 : 330).jpeg().toBuffer();
  tiles.push({ page, shape, buf });
}
let y = 0; const comps = [];
for (const t of tiles) { const m = await sharp(t.buf).metadata(); comps.push({ input: t.buf, left: t.shape === 'land' ? 0 : 920, top: t.shape === 'land' ? y : y - 0 }); if (t.shape === 'port') y += 330; }
await sharp({ create: { width: 1260, height: y, channels: 3, background: '#222' } }).composite(comps).jpeg().toFile(out);
console.log('ok');
