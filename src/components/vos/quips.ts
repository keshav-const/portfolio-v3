/*
 * What the Terminal says when the assistant can't answer. The chat route tags every failure with a kind;
 * each kind has a pool of lines and the Terminal never shows the same line twice in a row. Every line ends
 * with something the visitor can still do, so a failure is never a dead end.
 */
export type QuipKind = 'quota' | 'rate' | 'offline' | 'upstream' | 'timeout' | 'stream' | 'network' | 'empty' | 'bad' | 'unknown' | 'thinking';

const POOLS: Record<QuipKind, string[]> = {
  // the Gemini quota for the day (or minute) is spent
  quota: [
    'The ship has spent its thinking budget for now. The commands still run on muscle memory: try help.',
    "Comms quota exhausted. Even Gemini needs a break. Meanwhile, ls and open work fine.",
    "I've used up today's words. Ask again later, or open Files and read the work yourself.",
    'Out of fuel for small talk. The résumé is one command away: open resume.',
  ],
  // this site's own limit: too many questions in a minute
  rate: [
    "Easy there, five questions a minute is my limit. Breathe, then ask again.",
    'Too many transmissions in a row. The antenna is cooling down, give it a minute.',
    "You're faster than my uplink. Wait a few seconds; help still works now.",
  ],
  // no key on the server
  offline: [
    "The assistant isn't plugged in on this copy of the site. Commands work though: try help.",
    'No uplink tonight. I can still open things for you: ls, open files, open resume.',
  ],
  // the model service failed (after one retry)
  upstream: [
    "Gemini didn't answer, even on the second try. Space weather, probably. Try again in a bit.",
    "The far end of the link went quiet. I tried twice. Commands still work: help.",
    'Static on the line. Ask again shortly, or open Files while the storm passes.',
  ],
  timeout: [
    'That took longer than a lap around Ekatva, so I gave up waiting. Try a shorter question?',
    'The reply got lost somewhere past the moons. Ask again?',
  ],
  // the answer started and broke off
  stream: [
    "Lost the signal halfway through that answer. Sorry. Ask again and I'll start over.",
    'The transmission cut out mid-sentence. One more try?',
  ],
  // the visitor's own connection
  network: [
    "I can't reach the server; your connection may be down. Commands that open pages need it too.",
    "No route to the ground station. Check your connection and try again.",
  ],
  empty: [
    'I opened my mouth and nothing came out. Try asking that another way?',
    'Blank transmission. Rephrase, and I will try again.',
  ],
  bad: ["That message didn't make it through the airlock. Keep it under 2,000 characters?"],
  unknown: [
    "Not a command I know. Type help to see the ones I do.",
    'Unknown command. The manual is one word away: help.',
    "I don't speak that dialect yet. help lists what I understand.",
  ],
  // shown while waiting for the first words of an answer
  thinking: ['Thinking…', 'Consulting the ship’s log…', 'Asking the antenna…', 'Reading the stars…'],
};

const last: Partial<Record<QuipKind, number>> = {};

export function quip(kind: QuipKind): string {
  const pool = POOLS[kind] || POOLS.upstream;
  let i = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && i === last[kind]) i = (i + 1) % pool.length;
  last[kind] = i;
  return pool[i];
}

export function kindOf(status: number, body?: { kind?: string }): QuipKind {
  const k = body?.kind;
  if (k && k in POOLS) return k as QuipKind;
  if (status === 429) return 'quota';
  if (status === 400) return 'bad';
  if (status === 503) return 'offline';
  return 'upstream';
}
