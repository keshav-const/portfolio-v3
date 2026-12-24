import { type IconName } from '@/components/os/PixelIcon';

/*
 * What lives on the KL-1 desk: the icons, the console's commands and the instructions that run through the
 * pipeline window. Every instruction is taken from a highlight in src/config/Projects.tsx; nothing here adds facts.
 */
export interface DeskItem {
  id: string;
  label: string;
  href: string;
  icon: IconName;
  note: string;
}

export const deskItems: DeskItem[] = [
  { id: 'projects', label: 'Projects', href: '/projects', icon: 'folder', note: 'Five builds, written up from the code' },
  { id: 'rasta', label: 'Rasta', href: '/projects/rasta', icon: 'pin', note: 'Pipeline, Go API and agent as one system' },
  { id: 'promptlens', label: 'PromptLens', href: '/projects/promptlens', icon: 'lens', note: 'Chrome extension with a metered API' },
  { id: 'about', label: 'About', href: '/about', icon: 'person', note: 'What I work on, and how' },
  { id: 'experience', label: 'Experience', href: '/work-experience', icon: 'case', note: 'Roles and teams' },
  { id: 'resume', label: 'Resume', href: '/resume', icon: 'doc', note: 'One page' },
  { id: 'viyat', label: 'Viyat', href: '/viyat', icon: 'planet', note: 'A space game in the browser' },
  { id: 'notes', label: 'Notes', href: '/blog', icon: 'notes', note: 'Working notes' },
  { id: 'contact', label: 'Contact', href: '/contact', icon: 'mail', note: 'Write to me' },
];

export const projectIcons: Record<string, IconName> = {
  rasta: 'pin',
  promptlens: 'lens',
  scriptsmith: 'code',
  lexi: 'seal',
  'pipeline-builder': 'nodes',
};

// one instruction per stage tick; p is the project slug the instruction comes from
export const instructions: { op: string; arg: string; p: string }[] = [
  { op: 'GATE', arg: 'cheap model first', p: 'rasta' },
  { op: 'QUOTA', arg: 'per plan, per day', p: 'promptlens' },
  { op: 'EXTRACT', arg: 'claims + sources', p: 'rasta' },
  { op: 'SCORE', arg: 'quality, deterministic', p: 'scriptsmith' },
  { op: 'RESOLVE', arg: 'name → alias → fuzzy', p: 'rasta' },
  { op: 'RETRY', arg: 'backoff, next model', p: 'promptlens' },
  { op: 'CHUNK', arg: 'variables carried', p: 'lexi' },
  { op: 'LIMIT', arg: 'one Redis Lua call', p: 'rasta' },
  { op: 'VERIFY', arg: 'webhook HMAC', p: 'promptlens' },
  { op: 'SORT', arg: "Kahn's, no cycles", p: 'pipeline-builder' },
  { op: 'ETAG', arg: '304 not modified', p: 'rasta' },
  { op: 'BUDGET', arg: 'tokens by input size', p: 'scriptsmith' },
  { op: 'PREFILL', arg: 'ask only what is missing', p: 'lexi' },
  { op: 'FALLBACK', arg: 'plan without a model', p: 'rasta' },
];

export const stages = [
  { key: 'IF', name: 'Fetch' },
  { key: 'ID', name: 'Decode' },
  { key: 'EX', name: 'Execute' },
  { key: 'MEM', name: 'Memory' },
  { key: 'WB', name: 'Write back' },
];
