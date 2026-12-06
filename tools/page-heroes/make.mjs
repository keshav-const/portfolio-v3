// node make.mjs — encodes the inner pages' header pictures into public/page-heroes and their inline placeholders.
// Day crops come from the full-size river landscape, dusk crops (dark mode) from the evening grade of the hero.
import { createRequire } from 'module';
import fs from 'fs';
import { CROPS, SRC_DAY, SRC_DUSK } from './crops.mjs';
const require = createRequire('/Users/admin/Downloads/p_v3/package.json');
const sharp = require('sharp');
const root = '/Users/admin/Downloads/p_v3';
const out = `${root}/public/page-heroes`;
fs.mkdirSync(out, { recursive: true });
const SIZES = { land: { widths: [1280, 1920, 2560], fb: 1920, aspect: 3 }, port: { widths: [750, 1125], fb: 1125, aspect: 1.1 } };
const ph = fs.existsSync(`${root}/src/config/page-hero-placeholders.json`) ? JSON.parse(fs.readFileSync(`${root}/src/config/page-hero-placeholders.json`)) : {};
const only = process.argv[2];
for (const [mode, file] of [['day', SRC_DAY], ['dusk', SRC_DUSK]]) {
  const { width: W, height: H } = await sharp(file).metadata();
  for (const [page, c] of Object.entries(CROPS)) {
    if (only && page !== only) continue;
    for (const [shape, S] of Object.entries(SIZES)) {
      const r = c[shape]; const left = Math.round(r[0] * W), top = Math.round(r[1] * H), width = Math.round(r[2] * W);
      const height = Math.min(Math.round(width / S.aspect), H - top);
      const crop = await sharp(file).extract({ left, top, width, height }).toBuffer();
      for (const w of S.widths) await sharp(crop).resize(Math.min(w, width)).avif({ quality: 55, effort: 5 }).toFile(`${out}/${page}-${mode}-${shape}-${w}.avif`);
      await sharp(crop).resize(Math.min(S.fb, width)).webp({ quality: 78, effort: 5 }).toFile(`${out}/${page}-${mode}-${shape}-${S.fb}.webp`);
      const tiny = await sharp(crop).resize(48).blur(0.8).webp({ quality: 55 }).toBuffer();
      ph[`${page}-${mode}-${shape}`] = 'data:image/webp;base64,' + tiny.toString('base64');
    }
  }
}
fs.writeFileSync(`${root}/src/config/page-hero-placeholders.json`, JSON.stringify(ph, null, 2) + '\n');
console.log('ok');
