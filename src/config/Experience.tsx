// Work experience, from the résumé (Dec 2026). Every point is backed by commits in the company repositories.
// Example entry (image is optional, initials are shown without it):
// {
//   company: 'Company', position: 'Role', location: 'City (Remote)', startDate: 'Jan 2025', endDate: 'Present',
//   isCurrent: true, website: 'https://…', description: ['What you did, with *bold* for key results.'], technologies: [],
// },
export interface Technology {
  name: string;
  href: string;
  icon: React.ReactNode;
}

export interface Experience {
  company: string;
  position: string;
  location: string;
  image?: string;
  description: string[];
  startDate: string;
  endDate: string;
  website: string;
  x?: string;
  linkedin?: string;
  github?: string;
  technologies: Technology[];
  isCurrent: boolean;
  isBlur?: boolean;
}

export const experiences: Experience[] = [
  {
    company: 'Hero Vired',
    position: 'Software Development Engineer I',
    location: 'University-partner platform',
    startDate: 'Jul 2026',
    endDate: 'Present',
    isCurrent: true,
    website: '',
    technologies: [],
    description: [
      'Main contributor to the partner-incentives admin platform: about 91k of 210k surviving lines on main, about 238 API routes and 93 SQL migrations, triggers and scripts.',
      'Hardened payout runs against double payment: per-month ledger keys, invoice-exclusion checks and reconcile guards across loyalty, referral and incentive bonuses.',
      'Fixed incentive eligibility that missed about 88% of leads, paged a pool 13× larger with results unchanged across all 11 live campaigns, and moved lead-picker search into Postgres (about 4 min to 0.6 s).',
      'Built an outbox-based notification pipeline for about 45 event types: database triggers, idempotent dedupe keys, secret-guarded cron drains and batching past the 1,000-user auth cap.',
      "Built the AI partner assistant's tool layer and pitch writer (Mastra, Azure OpenAI): 19 tools, role-gated finance data, and compliance checked in code so every number traces to a source fact.",
      'Built a 133-case LLM eval harness (82% on the first baseline, p50 6.1 s), fixed token accounting that under-counted about 1,000×, and added per-partner daily token budgets.',
    ],
  },
  {
    company: 'Hero Vired',
    position: 'Software Engineering Intern',
    location: 'University-partner platform',
    startDate: 'Jan 2026',
    endDate: 'Jun 2026',
    isCurrent: false,
    website: '',
    technologies: [],
    description: [
      'Built the university admin panel from scratch (Express 5, Supabase, React 19), then added super-admin access control, token refresh with idle logout, and an audit log.',
      'Stopped silent production row deletions by write-protecting shared catalog tables that another module was changing outside the audit log.',
      'Built the first incentives engine (campaign builder, cohorts, partner rate caps, evaluator over a materialized view of leads) and a CRM integration for referral duplicate checks.',
    ],
  },
  {
    company: 'IPO tracker',
    position: 'Software Developer Intern',
    location: 'Internship',
    startDate: 'Jun 2025',
    endDate: 'Jul 2025',
    isCurrent: false,
    website: '',
    technologies: [],
    description: [
      'Built and deployed a full-stack IPO tracker (React, Express, PostgreSQL) with a JWT-secured admin dashboard, PDF upload and search filters.',
    ],
  },
];
