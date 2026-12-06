// The picture behind each inner page's header. Files live in public/page-heroes as
// `<name>-<day|dusk>-<land|port>-<width>.avif` (plus one .webp fallback per shape); tools/page-heroes/make.mjs
// cuts them from the hero landscape. To use your own picture for a page, export it under the same names
// (or add an entry here) and rerun the script.
export const pageHeroes = {
  projects: { dusk: true, focus: '30% 70%' },
  'work-experience': { dusk: true, focus: '70% 60%' },
  blog: { dusk: true, focus: '50% 70%' },
  contact: { dusk: true, focus: '50% 60%' },
  resume: { dusk: true, focus: '50% 40%' },
  // a render from the game itself, the same in both themes; busier, so the words get an even veil behind them
  viyat: { dusk: false, focus: '50% 55%', wash: true },
} as const;

export type PageHeroName = keyof typeof pageHeroes;
