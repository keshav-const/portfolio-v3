/*
 * Small pixel icons for the KL-1 desk, drawn on a 14 × 14 grid. Letters pick the colour:
 * k outline, p paper, a signal amber, d dark, m mid grey. Each row is merged into runs so an icon is a
 * handful of rects. Colours come from CSS variables, so the icons follow the theme.
 */
const ICONS: Record<string, string[]> = {
  console: [
    '..............', '.kkkkkkkkkkkk.', '.kddddddddddk.', '.kdaddddddddk.', '.kddadddddddk.', '.kdaddaaaaddk.',
    '.kddddddddddk.', '.kddddddddddk.', '.kkkkkkkkkkkk.', '.kmmmmmmmmmmk.', '..kkkkkkkkkk..', '....kmmmmk....',
    '...kkkkkkkk...', '..............',
  ],
  folder: [
    '..............', '.kkkkk........', '.kaaaak.......', '.kaaaaakkkkkk.', '.kaaaaaaaaaak.', '.kkkkkkkkkkkk.',
    '.kaaaaaaaaaak.', '.kaaaaaaaaaak.', '.kaaaaaaaaaak.', '.kaaaaaaaaaak.', '.kaaaaaaaaaak.', '.kkkkkkkkkkkk.',
    '..............', '..............',
  ],
  doc: [
    '..kkkkkkkk....', '..kppppppkk...', '..kppppppkpk..', '..kppppppkkkk.', '..kpddddddppk.', '..kpppppppppk.',
    '..kpdddddddpk.', '..kpppppppppk.', '..kpaaaappppk.', '..kpppppppppk.', '..kpddddddppk.', '..kpppppppppk.',
    '..kkkkkkkkkkk.', '..............',
  ],
  seal: [
    '..kkkkkkkk....', '..kppppppkk...', '..kppppppkpk..', '..kppppppkkkk.', '..kpddddddppk.', '..kpppppppppk.',
    '..kpdddddddpk.', '..kpppppppppk.', '..kpddddppppk.', '..kppppppaaak.', '..kpdddppaaak.', '..kpppppppaak.',
    '..kkkkkkkkkkk.', '..............',
  ],
  person: [
    '..............', '.....kkkk.....', '....kppppk....', '...kppppppk...', '...kpdppdpk...', '...kppppppk...',
    '....kpaapk....', '.....kkkk.....', '...kkaaaakk...', '..kaaaaaaaak..', '.kaaaaaaaaaak.', '.kaaaaaaaaaak.',
    '.kkkkkkkkkkkk.', '..............',
  ],
  mail: [
    '..............', '..............', '.kkkkkkkkkkkk.', '.kkppppppppkk.', '.kpkppppppkpk.', '.kppkppppkppk.',
    '.kpppkaakpppk.', '.kppppkkppppk.', '.kppppppppppk.', '.kppppppppppk.', '.kkkkkkkkkkkk.', '..............',
    '..............', '..............',
  ],
  case: [
    '..............', '..............', '.....kkkk.....', '....k....k....', '.kkkkkkkkkkkk.', '.kaaaaaaaaaak.',
    '.kaaaaaaaaaak.', '.kkkkkddkkkkk.', '.kaaaakkaaaak.', '.kaaaaaaaaaak.', '.kaaaaaaaaaak.', '.kkkkkkkkkkkk.',
    '..............', '..............',
  ],
  planet: [
    '..............', '...........a..', '.....kkkk.....', '...kkaaaakk...', '..kaappaaaak..', '..kaaaaaaaak..',
    'pppkkkkkkkkppp', '..kaaaaaaaak..', '..kaaaaaaddk..', '...kkaaddkk...', '.....kkkk.....', '..............',
    '..a...........', '..............',
  ],
  notes: [
    '..............', '..kkkkkkkkkk..', '.dkppppppppk..', '..kpddddddpk..', '.dkppppppppk..', '..kpddddpppk..',
    '.dkppppppppk..', '..kpdddddppk..', '.dkppppppppk..', '..kppppppppk..', '..kkkkkkkkkk..', '..............',
    '..............', '..............',
  ],
  chip: [
    '..............', '....k.k.k.k...', '..kkkkkkkkkkk.', '..kdddddddddk.', 'kkkdaaaaaaadkk', '..kdapppppadk.',
    'kkkdapdddpadkk', '..kdapppppadk.', 'kkkdaaaaaaadkk', '..kdddddddddk.', '..kkkkkkkkkkk.', '....k.k.k.k...',
    '..............', '..............',
  ],
  pin: [
    '..............', '.....kkkk.....', '....kaaaak....', '...kaakkaak...', '...kakppkak...', '...kaakkaak...',
    '....kaaaak....', '.....kaak.....', '......kk......', '..dddd..dddd..', '..............', '.pppppppppppp.',
    '..............', '..............',
  ],
  lens: [
    '..............', '...kkkkk......', '..kppppak.....', '.kppppppak....', '.kpppppppk....', '.kpppppppk....',
    '.kapppppak....', '..kaaaaak.....', '...kkkkkdk....', '........kdk...', '.........kdk..', '..........kk..',
    '..............', '..............',
  ],
  code: [
    '..............', '.kkkkkkkkkkkk.', '.kaaaaaaaaaak.', '.kkkkkkkkkkkk.', '.kppppppppppk.', '.kppkppdpkppk.',
    '.kpkppdpppkpk.', '.kppkdpppkppk.', '.kppppppppppk.', '.kppppppppppk.', '.kkkkkkkkkkkk.', '..............',
    '..............', '..............',
  ],
  nodes: [
    '..............', '.kkk..........', '.kak..........', '.kkkd.........', '....d...kkk...', '.....dddkak...',
    '....d...kkkd..', '...d........d.', '.kkk.......kkk', '.kak.......kak', '.kkk.......kkk', '..............',
    '..............', '..............',
  ],
};

export type IconName = keyof typeof ICONS;

const FILL: Record<string, string> = {
  k: 'var(--px-k)',
  p: 'var(--px-p)',
  a: 'var(--px-a)',
  d: 'var(--px-d)',
  m: 'var(--px-m)',
};

export function PixelIcon({ name, size = 44, className = '' }: { name: IconName; size?: number; className?: string }) {
  const rows = ICONS[name] ?? ICONS.doc;
  const rects: React.ReactNode[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < 14) {
      const c = row[x] ?? '.';
      let w = 1;
      while (x + w < 14 && row[x + w] === c) w++;
      if (c !== '.' && FILL[c]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={w} height={1} fill={FILL[c]} />);
      x += w;
    }
  });
  return (
    <svg viewBox="0 0 14 14" width={size} height={size} aria-hidden className={`pixel shrink-0 ${className}`}>
      {rects}
    </svg>
  );
}
