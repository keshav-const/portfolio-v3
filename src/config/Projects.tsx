import { Project } from '@/types/project';

// Every description and highlight here was checked against the code in the repository, not copied from READMEs.
// Don't add numbers (users, entity counts, speed-ups) unless they can be shown.
export const projects: Project[] = [
  {
    title: 'Rasta',
    visual: {
      cover: 'rasta',
      shots: [
        { src: 'rasta-khoj', host: 'khoj-beta-five.vercel.app' },
        { src: 'rasta-tastetrail', host: 'qloo-taste-concierge-silk.vercel.app' },
      ],
    },
    kind: 'One system, three parts',
    description:
      'A sourced knowledge graph of places and culture in India. An LLM pipeline builds it, a Go API serves it, and a tool-calling agent plans trips on top of it.',
    roles: ['Applied AI', 'AI Backend', 'SDE'],
    stack: ['Python', 'Go', 'TypeScript', 'PostgreSQL', 'Redis', 'LLM APIs', 'Next.js'],
    parts: [
      {
        name: 'Pipeline',
        lang: 'Python',
        what: 'LLMs turn videos, wikis, blogs and podcasts into places, traditions and claims, each linked to its sources.',
        github: 'https://github.com/keshav-const/rasta',
        live: 'https://khoj-beta-five.vercel.app',
      },
      {
        name: 'Khoj API',
        lang: 'Go',
        what: 'Serves the graph with API-key plans, Redis rate limiting, ETag caching, and trust and freshness scores.',
        github: 'https://github.com/keshav-const/rasta-api',
        live: 'https://khoj-ibli.onrender.com/swagger/',
      },
      {
        name: 'Taste Concierge',
        lang: 'TypeScript',
        what: 'An agent that turns your taste in music, film and food into an itinerary, checking every pick against the graph.',
        github: 'https://github.com/keshav-const/qloo-taste-concierge',
        live: 'https://qloo-taste-concierge-silk.vercel.app',
      },
    ],
    highlights: [
      'Eight-stage pipeline with a cheap gate model in front of the expensive extraction call',
      'Entity resolution by exact name, then alias, then fuzzy match; unclear cases go to a review queue',
      'Plan-aware rate limiting in one atomic Redis Lua call, plus strong ETags and 304s',
      'Hand-written tool-calling loop with provider fallback, and a plan built without any model if all of them fail',
    ],
    github: 'https://github.com/keshav-const/rasta',
    live: 'https://khoj-beta-five.vercel.app',
    featured: true,
    details: true,
    projectDetailsPageSlug: '/projects/rasta',
  },
  {
    title: 'PromptLens',
    visual: {
      cover: 'promptlens',
      tree: {
        repo: 'keshav-const/promptlens',
        lines: [
          'backend/src/',
          '  middlewares/',
          '    quota.ts',
          '    rateLimiter.ts',
          '  services/',
          '    billing.service.ts',
          '    gemini.service.ts',
          'extension/src/',
          '  background/background.ts',
          '  content/contentScript.ts',
          'web/src/pages/',
        ],
      },
    },
    kind: 'Chrome extension · metered API',
    description:
      'A Chrome extension that rewrites prompts inside ChatGPT and Gemini, backed by a metered Express API and a usage dashboard.',
    roles: ['Applied AI', 'AI Backend', 'SDE'],
    stack: ['TypeScript', 'Express', 'MongoDB', 'Gemini', 'Next.js', 'Jest'],
    highlights: [
      'Per-plan daily quotas plus general and strict rate limiters',
      'Gemini model fallback with retries and exponential backoff',
      'Webhook signatures verified with HMAC, plus an idempotent event store',
      'About 60 backend tests against an in-memory MongoDB, and a Playwright end-to-end spec',
    ],
    github: 'https://github.com/keshav-const/promptlens',
    featured: true,
    details: true,
    projectDetailsPageSlug: '/projects/promptlens',
  },
  {
    title: 'ScriptSmith',
    visual: { cover: 'scriptsmith', shots: [{ src: 'scriptsmith', host: 'scriptsmith-two.vercel.app' }] },
    kind: 'AI code review tool',
    description:
      'A Monaco-based tool that analyses, rates, fixes and documents code with Gemini, running on serverless edge functions.',
    roles: ['Applied AI', 'SDE'],
    stack: ['React', 'TypeScript', 'Supabase Edge Functions', 'Gemini'],
    highlights: [
      'Prompt strategy and output-token budget scale with the size of the input',
      'A deterministic quality score computed on top of the model output',
      'Multi-turn "code mentor" chat with saved history',
    ],
    github: 'https://github.com/keshav-const/scriptsmith-ai-craft',
    live: 'https://scriptsmith-two.vercel.app',
    featured: true,
    details: false,
    projectDetailsPageSlug: '/projects/scriptsmith',
  },
  {
    title: 'Lexi',
    visual: {
      cover: 'lexi',
      tree: {
        repo: 'keshav-const/Lexi',
        lines: [
          'backend/',
          '  main.py',
          '  routers/',
          '    chat.py  drafts.py',
          '    templates.py  upload.py',
          '  services/',
          '    document_parser.py',
          '    gemini_service.py',
          '    template_service.py',
          '  prompts/',
          'frontend/src/app/',
        ],
      },
    },
    kind: 'Document AI service',
    description:
      'A FastAPI service that uses Gemini to turn legal documents into variable templates and drafts new ones through chat.',
    roles: ['Applied AI', 'AI Backend'],
    stack: ['Python', 'FastAPI', 'SQLAlchemy', 'Gemini', 'Next.js'],
    highlights: [
      'Chunked variable extraction for long documents; each chunk sees the variables already found',
      'Chat flow picks a template, pre-fills what it can and asks only for what is missing',
      'Routers split by domain, with a service layer and Pydantic models',
    ],
    github: 'https://github.com/keshav-const/Lexi',
    featured: true,
    details: false,
    projectDetailsPageSlug: '/projects/lexi',
  },
  {
    title: 'Pipeline Builder',
    visual: {
      cover: 'pipeline-builder',
      tree: {
        repo: 'keshav-const/VectorShift_assessment',
        lines: [
          'frontend/src/nodes/',
          '  BaseNode.js',
          '  inputNode.js  outputNode.js',
          '  llmNode.js  textNode.js',
          '  apiNode.js  filterNode.js',
          '  conditionalNode.js',
          '  mergerNode.js  noteNode.js',
          'backend/',
          '  main.py',
        ],
      },
    },
    kind: 'Node editor · technical assessment',
    description:
      'A drag-and-drop pipeline editor in ReactFlow, with a FastAPI check that the graph is acyclic.',
    roles: ['SDE'],
    stack: ['React', 'ReactFlow', 'Zustand', 'FastAPI'],
    highlights: [
      'One BaseNode abstraction behind nine node types',
      'Text node creates an input handle for every {{variable}} it contains',
      "Cycle detection with Kahn's topological sort",
    ],
    github: 'https://github.com/keshav-const/VectorShift_assessment',
    featured: false,
    details: false,
    projectDetailsPageSlug: '/projects/pipeline-builder',
  },
];
