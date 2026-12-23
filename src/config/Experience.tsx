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
      'Own the partner incentives engine (Node.js, Supabase Postgres): cohort rules, campaign scheduling, coupons with two expiry dates, parent/child partner scoping, crons and an analytics control panel.',
      'Cut lead-picker load time from about 4 minutes to 0.6 s by moving search and paging into Postgres instead of ~330 client round trips over ~38k leads.',
      'Built an event-driven notification system with ~45 event types across universities, leads, loyalty, teams and admissions, with email templates and batching past the 1,000-user auth limit.',
      'Built Guide, an AI assistant for partners (Mastra, Azure OpenAI, Hono, Langfuse): 19 tools, lead submission straight into the platform form, a pitch writer, and a 133-case eval suite graded by an LLM rubric.',
      'Shipped a loyalty and multiplier programme, a scheduled-change queue for university data, three-level role access, payout-run bonuses and OTP login, across the admin CMS, the partner app and the lead service.',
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
      'Scaffolded the university admin panel (Express 5, Supabase, React 19/Vite) and grew it into the admin CMS: universities, programmes, offers and loan partners, with bulk cloning and filters.',
      'Added the security layer: super-admin and permission middleware, refresh tokens with silent renewal and idle logout, password reset and an audit log of admin edits.',
      'Built the first incentives module, a CRM integration for referral duplicate checks and lead-state sync, and Supabase Storage for university assets.',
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
