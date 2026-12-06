'use client';

import { type Project, type Role } from '@/types/project';
import { useState } from 'react';
import { ProjectList } from './ProjectList';

const ROLES: Role[] = ['Applied AI', 'AI Backend', 'SDE'];

/** The projects page list with a row of role filters above it. */
export function ProjectBrowser({ projects }: { projects: Project[] }) {
  const [role, setRole] = useState<Role | null>(null);
  const shown = role ? projects.filter((p) => p.roles.includes(role)) : projects;
  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-foreground text-background border-foreground'
        : 'border-border text-muted-foreground hover:text-foreground hover:border-foreground/30'
    }`;
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Filter projects by role">
        <button type="button" aria-pressed={!role} onClick={() => setRole(null)} className={chip(!role)}>
          All <span className="opacity-60">{projects.length}</span>
        </button>
        {ROLES.map((r) => {
          const n = projects.filter((p) => p.roles.includes(r)).length;
          return (
            <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(role === r ? null : r)} className={chip(role === r)}>
              {r} <span className="opacity-60">{n}</span>
            </button>
          );
        })}
      </div>
      <ProjectList key={role ?? 'all'} className="animate-fade-in-blur mt-6" projects={shown} leadFirst={!role} />
    </>
  );
}
