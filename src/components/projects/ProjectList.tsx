import { type Project } from '@/types/project';
import { Link } from 'next-view-transitions';
import React from 'react';
import { ProjectVisual } from './ProjectVisual';

interface ProjectListProps {
  projects: Project[];
  className?: string;
  // the first project gets a larger, lifted row
  leadFirst?: boolean;
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="hover:text-foreground inline-flex items-center gap-1 underline-offset-4 hover:underline"
    >
      {children}
    </a>
  );
}

function Title({ p, lead }: { p: Project; lead: boolean }) {
  return (
    <>
      <p className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1">{p.kind}</p>
      <h3 className={`display mt-1.5 ${lead ? 'text-[2.4rem] leading-none sm:text-5xl' : 'text-[1.9rem] leading-tight'}`}>
        {p.details ? (
          <Link href={p.projectDetailsPageSlug} className="hover:text-mint-ink transition-colors">
            {p.title}
          </Link>
        ) : (
          p.title
        )}
      </h3>
    </>
  );
}

function Roles({ p }: { p: Project }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Roles">
      {p.roles.map((r) => (
        <li key={r} className="bg-accent text-accent-foreground rounded-full px-2.5 py-0.5 text-xs font-medium">
          {r}
        </li>
      ))}
    </ul>
  );
}

function Links({ p }: { p: Project }) {
  return (
    <p className="text-muted-foreground mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
      {p.details && (
        <Link href={p.projectDetailsPageSlug} className="text-foreground underline-offset-4 hover:underline">
          Case study →
        </Link>
      )}
      {!p.parts && p.live && <ExtLink href={p.live}>Live ↗</ExtLink>}
      {!p.parts && p.github && <ExtLink href={p.github}>Code ↗</ExtLink>}
    </p>
  );
}

function Highlights({ p, columns = false }: { p: Project; columns?: boolean }) {
  return (
    <ul className={`text-[15px] leading-snug ${columns ? 'grid gap-x-10 gap-y-2.5 md:grid-cols-2' : 'space-y-2.5'}`}>
      {p.highlights.map((h) => (
        <li key={h} className="flex gap-3">
          <span aria-hidden className="bg-mint mt-[0.5em] size-1.5 shrink-0 rounded-full" />
          <span>{h}</span>
        </li>
      ))}
    </ul>
  );
}

const Stack = ({ p }: { p: Project }) => (
  <p className="text-muted-foreground mt-5 font-mono text-xs leading-relaxed">{p.stack.join('  ·  ')}</p>
);

function Parts({ p }: { p: Project }) {
  if (!p.parts) return null;
  return (
    // a project made of several repositories: one column per part
    <ol className="border-border mt-8 grid gap-px overflow-hidden rounded-2xl border bg-[var(--border)] md:grid-cols-3">
      {p.parts.map((part, i) => (
        <li key={part.name} className="bg-background flex flex-col p-5">
          <p className="text-muted-foreground text-xs font-medium">
            Part {i + 1} · {part.lang}
          </p>
          <h4 className="mt-1 text-lg font-semibold tracking-tight">{part.name}</h4>
          <p className="text-muted-foreground mt-1.5 flex-1 text-[14.5px] leading-snug">{part.what}</p>
          <p className="mt-4 flex gap-4 text-sm font-medium">
            {part.live && <ExtLink href={part.live}>Live ↗</ExtLink>}
            {part.github && <ExtLink href={part.github}>Code ↗</ExtLink>}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function ProjectRow({ project: p, lead = false, index }: { project: Project; lead?: boolean; index: number }) {
  const num = (
    <span className="text-mint-ink font-mono text-xs font-medium tracking-wider">{String(index + 1).padStart(2, '0')}</span>
  );
  if (lead) {
    // the lead project: words beside a large picture, then what is in it, then its parts
    return (
      <article className="group bg-card border-border shadow-lift rounded-[1.75rem] border p-4 sm:p-6">
        <div className="grid gap-6 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-8">
          <div className="px-2 pt-3 sm:px-3 md:pb-3">
            {num}
            <Title p={p} lead />
            <p className="text-muted-foreground mt-3 text-[16px] leading-relaxed">{p.description}</p>
            <Roles p={p} />
            <Links p={p} />
          </div>
          {p.visual && <ProjectVisual visual={p.visual} className="aspect-[16/10] md:aspect-auto md:min-h-[22rem]" />}
        </div>
        <div className="px-2 pt-8 sm:px-3">
          <Highlights p={p} columns />
          <Stack p={p} />
          <Parts p={p} />
        </div>
      </article>
    );
  }
  const flip = index % 2 === 0; // alternate which side the picture is on
  return (
    <article className="group bg-card/60 border-border hover:bg-card rounded-[1.75rem] border p-4 transition-colors sm:p-5">
      <div className="grid gap-6 md:grid-cols-2 md:gap-8">
        {p.visual && (
          <ProjectVisual
            visual={p.visual}
            className={`aspect-[16/10] md:aspect-auto md:min-h-[19rem] ${flip ? 'md:order-last' : ''}`}
          />
        )}
        <div className="px-2 py-2 sm:px-3">
          {num}
          <Title p={p} lead={false} />
          <p className="text-muted-foreground mt-3 text-[15.5px] leading-relaxed">{p.description}</p>
          <Roles p={p} />
          <div className="mt-5">
            <Highlights p={p} />
          </div>
          <Stack p={p} />
          <Links p={p} />
        </div>
      </div>
      {p.parts && (
        <div className="px-2 pb-2 sm:px-3">
          <Parts p={p} />
        </div>
      )}
    </article>
  );
}

export function ProjectList({ projects, className = '', leadFirst = false }: ProjectListProps) {
  if (projects.length === 0) {
    return <p className="text-muted-foreground py-8">No projects yet.</p>;
  }
  const [first, ...rest] = projects;
  return (
    <div className={className}>
      {leadFirst ? (
        <>
          <ProjectRow project={first} lead index={0} />
          <div className="mt-5 space-y-5">
            {rest.map((p, i) => (
              <ProjectRow key={p.title} project={p} index={i + 1} />
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-5">
          {projects.map((p, i) => (
            <ProjectRow key={p.title} project={p} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
