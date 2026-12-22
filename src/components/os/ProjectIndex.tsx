'use client';

import { projectIcons } from '@/config/Desk';
import { type Project, type Role } from '@/types/project';
import { Link } from 'next-view-transitions';
import { useState } from 'react';

import { PixelIcon } from './PixelIcon';

const ROLES: (Role | 'All')[] = ['All', 'Applied AI', 'AI Backend', 'SDE'];

export function ProjectIndex({ projects }: { projects: Project[] }) {
  const [role, setRole] = useState<Role | 'All'>('All');
  const shown = projects.filter((p) => role === 'All' || p.roles.includes(role));
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center gap-2 font-mono text-[12px]" role="group" aria-label="Filter by role">
        <span className="text-muted-foreground mr-1 tracking-[0.18em] uppercase">Role</span>
        {ROLES.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={role === r}
            onClick={() => setRole(r)}
            className={`key px-2.5 py-0.5 ${role === r ? 'bg-foreground text-background' : 'bg-card hover:bg-accent'}`}
          >
            {r}
          </button>
        ))}
      </div>
      <ol className="border-border border-t-[1.5px]">
        {shown.map((p) => {
          const slug = p.projectDetailsPageSlug.split('/').pop() as string;
          const n = projects.indexOf(p) + 1;
          return (
            <li key={p.title} className="border-border border-b-[1.5px]">
              <Link href={p.projectDetailsPageSlug} className="group grid grid-cols-[2rem_3.5rem_1fr] gap-x-4 py-8 sm:grid-cols-[2.5rem_4rem_1fr]">
                <span className="text-muted-foreground pt-1 font-mono text-[12px]">{String(n).padStart(2, '0')}</span>
                <span className="win grid size-14 place-items-center transition-transform group-hover:-translate-y-0.5 sm:size-16">
                  <PixelIcon name={projectIcons[slug] ?? 'doc'} size={36} />
                </span>
                <span>
                  <span className="text-muted-foreground block font-mono text-[11px] tracking-[0.18em] uppercase">{p.kind}</span>
                  <span className="serif mt-1 block text-[2.1rem] leading-none tracking-tight group-hover:underline group-hover:decoration-[1.5px] group-hover:underline-offset-[6px]">
                    {p.title}
                  </span>
                  <span className="text-muted-foreground mt-2 block font-mono text-[11.5px]">{p.roles.join('  ·  ')}</span>
                  <span className="serif mt-3 block text-[1.08rem] leading-relaxed">{p.description}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
