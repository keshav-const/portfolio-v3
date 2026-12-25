// Work experience, from the resume (Dec 2026). Every point is backed by commits in the company repositories.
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
      'Built the AI partner assistant end to end (Mastra, Azure OpenAI, Hono): a streaming agent service that onboards partners in chat (PAN and bank details confirmed only by KYC tool calls), submits leads with OTP, and answers finance, university and lead questions through 20+ grounded, role-gated tools, rendered as cards with follow-ups.',
      'Built its pitch writer: programme pitches in English and Hinglish with offers and scholarships checked against the catalogue and compliance enforced in code, so every number traces to a source fact; pitches persist across restarts.',
      'Made the agent measurable and cheap to run: a 133-case LLM eval harness with rubric grading and an admin review tab (82% on the first baseline, p50 6.1 s); fixed token accounting that under-counted about 1,000×, and added per-partner daily token budgets.',
      'Built the partner incentives, cohort and loyalty program system end to end: campaign builder, cohorts, partner rate caps, a lead evaluator over a materialized view, and loyalty, referral and incentive payouts guarded against double payment (about 91k of 210k lines, 238 API routes, 93 SQL files).',
      'Fixed incentive eligibility that missed about 88% of leads, paged a pool 13× larger with results unchanged across all 11 live campaigns, and moved lead-picker search into Postgres (about 4 min to 0.6 s).',
      'Built an outbox-based notification pipeline for about 45 event types: database triggers, idempotent dedupe keys, secret-guarded cron drains and batching past the 1,000-user auth cap.',
    ],
  },
  {
    company: 'Hero Vired',
    position: 'Full Stack Developer Intern',
    location: 'University-partner platform',
    startDate: 'Jan 2026',
    endDate: 'Jun 2026',
    isCurrent: false,
    website: '',
    technologies: [],
    description: [
      'Built the university admin panel from scratch (Express 5, Supabase, React 19), then added super-admin access control, token refresh with idle logout, and an audit log.',
      'Stopped silent production row deletions by write-protecting shared catalog tables that another module was changing outside the audit log.',
      'Integrated the CRM into the referral flow for duplicate checks and lead-state sync.',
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
