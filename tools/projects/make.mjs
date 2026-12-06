// node tools/projects/make.mjs — encodes the pictures on the project cards into public/projects:
//  - covers: crops of the river landscape behind each card (day, and the evening grade for dark mode)
//  - shots: screenshots of the live sites (sources in tools/projects/shots, 1440×900 captures of the real pages)
// To refresh a screenshot, replace its file in shots/ and rerun.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('/Users/admin/Downloads/p_v3/package.json');
const sharp = require('sharp');
const root = '/Users/admin/Downloads/p_v3';
const out = `${root}/public/projects`;
fs.mkdirSync(out, { recursive: true });
const SRC = { day: '/Users/admin/Downloads/digital-art-style-river-nature-landscape.jpg', dusk: `${root}/public/meadow/dusk-land-scene-3840.avif` };
// [left, top, width] as fractions of the picture; covers are 16:10
const COVERS = {
  rasta: [0.2, 0.04, 0.52],
  promptlens: [0.54, 0.0, 0.46],
  scriptsmith: [0.3, 0.42, 0.46],
  lexi: [0.0, 0.36, 0.44],
  'pipeline-builder': [0.56, 0.44, 0.44],
};
for (const [mode, file] of Object.entries(SRC)) {
  const { width: W, height: H } = await sharp(file).metadata();
  for (const [name, c] of Object.entries(COVERS)) {
    const left = Math.round(c[0] * W), top = Math.round(c[1] * H), width = Math.round(c[2] * W);
    const height = Math.min(Math.round(width / 1.6), H - top);
    const crop = await sharp(file).extract({ left, top, width, height }).toBuffer();
    for (const w of [640, 1200]) await sharp(crop).resize(w).avif({ quality: 50, effort: 5 }).toFile(`${out}/cover-${name}-${mode}-${w}.avif`);
    await sharp(crop).resize(1200).webp({ quality: 74, effort: 5 }).toFile(`${out}/cover-${name}-${mode}-1200.webp`);
  }
}
for (const f of fs.readdirSync(`${root}/tools/projects/shots`)) {
  const name = f.replace(/\.\w+$/, '');
  const src = `${root}/tools/projects/shots/${f}`;
  for (const w of [640, 1200]) await sharp(src).resize(w).avif({ quality: 62, effort: 5 }).toFile(`${out}/shot-${name}-${w}.avif`);
  await sharp(src).resize(1200).webp({ quality: 80, effort: 5 }).toFile(`${out}/shot-${name}-1200.webp`);
}
console.log('ok');
