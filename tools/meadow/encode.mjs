import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('/Users/admin/Downloads/p_v3/package.json');
const sharp = require('sharp');
const out = '/Users/admin/Downloads/p_v3/public/meadow';
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const ph = {};
for (const mode of ['day', 'dusk']) for (const [shape, widths, fb] of [['land', [1280, 1920, 2560, 3840], 1920], ['port', [750, 1125, 1500], 1125]]) {
  for (const layer of ['sky', 'far', 'mid', 'fore']) {
    const src = `final/${mode}-${shape}-${layer}.png`;
    for (const w of widths) {
      await sharp(src).resize(w).avif({ quality: layer === 'sky' ? 60 : 55, effort: 5 }).toFile(`${out}/${mode}-${shape}-${layer}-${w}.avif`);
    }
    await sharp(src).resize(fb).webp({ quality: 80, effort: 5 }).toFile(`${out}/${mode}-${shape}-${layer}-${fb}.webp`);
  }
  const comp = await sharp(`final/${mode}-${shape}-sky.png`).composite(['far', 'mid', 'fore'].map((l) => ({ input: `final/${mode}-${shape}-${l}.png` }))).png().toBuffer();
  const tiny = await sharp(comp).resize(48).blur(0.8).webp({ quality: 55 }).toBuffer();
  ph[`${mode}-${shape}`] = 'data:image/webp;base64,' + tiny.toString('base64');
  if (mode === 'day' && shape === 'land') await sharp(comp).resize(1200, 630, { fit: 'cover', position: 'bottom' }).png().toFile('og-bg.png');
}
fs.writeFileSync('/Users/admin/Downloads/p_v3/src/config/meadow-placeholders.json', JSON.stringify(ph, null, 2));
console.log('ok');
