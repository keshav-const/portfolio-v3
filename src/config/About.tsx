// About: the short bio and what each role means in practice.
// From the resume (Dec 2026).
export const about = {
  name: 'Keshav Laddha',
  description:
    'Software engineer working across applied AI, AI backends and full-stack product engineering.',
  // shown on the home page; the bracketed note is visible on purpose until the resume arrives
  bio: [
    'I like the part of AI work that happens after the demo: getting answers grounded in the right data, keeping latency and cost in check, and wrapping it all in services and interfaces that hold up when real people use them.',
    'I am a Software Development Engineer at Hero Vired, where I joined as a full stack intern in January 2026. I built the partner-facing AI assistant end to end on Mastra and Azure OpenAI: tool-calling agents grounded in live data, a pitch writer with compliance checked in code, evals and token budgets. I also work on the backend and data layer it runs on: incentives, payouts and notifications. I studied Electronics and Communication Engineering at LNMIIT Jaipur (2022–2026).',
  ],
};

// The three roles, with what each one covers. Every point is backed by a project on this site.
export const lanes = [
  {
    no: '01',
    title: 'Applied AI',
    line: 'Models that answer from evidence, not memory.',
    points: [
      'LLM extraction where every claim links to its source',
      'Tool-calling agents that only state what a tool returned',
      'Prompt and output design, with a plan for when models fail',
    ],
  },
  {
    no: '02',
    title: 'AI Backend',
    line: 'The services that make model calls dependable.',
    points: [
      'Go and Python APIs with keys, plans, rate limits and caching',
      'Retries, backoff and fallback across LLM providers',
      'PostgreSQL, Redis and fuzzy and geo search',
    ],
  },
  {
    no: '03',
    title: 'Software Engineering',
    line: 'Whole products, front to back.',
    points: [
      'TypeScript, Python and Go',
      'Tested backends: Jest, Go unit tests and Playwright',
      'Next.js and React apps, and a Chrome extension',
    ],
  },
];
