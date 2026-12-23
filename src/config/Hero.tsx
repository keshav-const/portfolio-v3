/*
 * Hero: everything shown in the first screen of the home page.
 * Items marked PLACEHOLDER are waiting for the résumé and must be checked before launch.
 */
import Code from '@/components/svgs/Code';
import Github from '@/components/svgs/Github';
import LinkedIn from '@/components/svgs/LinkedIn';
import Mail from '@/components/svgs/Mail';

export const heroConfig = {
  name: 'Keshav Laddha',
  // cycles in the line under the name
  roles: ['Applied AI Engineer', 'AI Backend Engineer', 'Software Development Engineer'],
  title: 'Applied AI · AI Backend · Software Engineer',
  status: 'SDE-1 at Hero Vired',

  summary: {
    before: 'I build AI products ',
    mark: 'from the data up',
    after:
      ': pipelines that turn messy sources into facts a model can rely on, the services that serve them, and the agents and interfaces people use.',
  },

  // the main stack, used by the chat assistant and the About section
  stack: ['Python', 'TypeScript', 'Go', 'LLM APIs', 'Node.js', 'PostgreSQL', 'Redis', 'Next.js'],

  buttons: [
    { variant: 'default', text: 'See my work', href: '/#work' },
    { variant: 'outline', text: 'Get in touch', href: '/contact' },
  ],

  // a pointer to the strongest project, under the buttons
  latest: {
    label: 'Flagship',
    text: 'Rasta: an LLM pipeline, a Go API and an agent, as one system',
    href: '/projects/rasta',
  },
};

export const socialLinks = [
  { name: 'GitHub', href: 'https://github.com/keshav-const', icon: <Github /> },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/keshav-laddha-523473322/', icon: <LinkedIn /> },
  { name: 'Email', href: 'mailto:keshavladdha005@gmail.com', icon: <Mail /> },
  { name: 'LeetCode', href: 'https://leetcode.com/u/contsellator', icon: <Code /> },
];
