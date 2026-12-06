// Where each inner page's header crops the river landscape: [left, top, width] as fractions of the picture.
// land: a 3:1 band for wide screens; port: a ~1.1:1 crop for phones.
export const SRC_DAY = '/Users/admin/Downloads/digital-art-style-river-nature-landscape.jpg';
export const SRC_DUSK = '/Users/admin/Downloads/p_v3/public/meadow/dusk-land-scene-3840.avif';
export const CROPS = {
  projects: { land: [0.0, 0.3, 0.6], port: [0.0, 0.08, 0.4] },
  'work-experience': { land: [0.38, 0.0, 0.62], port: [0.6, 0.06, 0.4] },
  blog: { land: [0.2, 0.22, 0.6], port: [0.36, 0.26, 0.3] },
  contact: { land: [0.25, 0.42, 0.62], port: [0.42, 0.45, 0.42] },
  resume: { land: [0.15, 0.0, 0.7], port: [0.25, 0.0, 0.45] },
};
