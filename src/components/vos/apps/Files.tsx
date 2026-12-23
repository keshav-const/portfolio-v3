'use client';

import { experiences } from '@/config/Experience';
import { projects } from '@/config/Projects';
import React, { useMemo, useState } from 'react';

import { Icon, type IconName } from '../icons';
import { useGo } from '../useGo';

/*
 * Files: the work as folders. Projects, Work, Notes and Viyat on the left; one click selects a row and shows
 * what it is underneath, Return or a double-click opens its page. Arrow keys move through the list.
 */
export interface NotePreview {
  slug: string;
  title: string;
  date?: string;
}

type Place = 'projects' | 'work' | 'notes' | 'viyat';
interface Row {
  key: string;
  name: string;
  what: string;
  href?: string;
  external?: string;
  meta?: string[];
  links?: { label: string; href: string }[];
  icon: IconName;
  cover?: string;
}

const plain = (s: string) => s.replace(/\*/g, '');

export function Files({
  notes,
  place: initialPlace = 'projects',
}: {
  notes: NotePreview[];
  place?: Place;
}) {
  const go = useGo();
  const [place, setPlace] = useState<Place>(initialPlace);
  const [sel, setSel] = useState(0);

  const rows: Record<Place, Row[]> = useMemo(
    () => ({
      projects: projects.map((p) => ({
        key: p.title,
        name: p.title,
        what: p.description,
        href: p.projectDetailsPageSlug,
        meta: [p.kind, p.stack.slice(0, 4).join(' · ')],
        links: [
          ...(p.github ? [{ label: 'Code', href: p.github }] : []),
          ...(p.live ? [{ label: 'Live', href: p.live }] : []),
        ],
        icon: 'files',
        cover: p.visual?.cover,
      })),
      work: experiences.map((e) => ({
        key: e.company + e.position,
        name: `${e.position}`,
        what: plain(e.description[0] || ''),
        href: '/work-experience',
        meta: [e.company, `${e.startDate} – ${e.endDate}`],
        icon: 'work',
      })),
      notes: notes.map((n) => ({
        key: n.slug,
        name: n.title,
        what: n.date || '',
        href: `/blog/${n.slug}`,
        icon: 'notes',
      })),
      viyat: [
        {
          key: 'viyat',
          name: 'Viyat',
          what: 'A space game in the browser: fly between planets, land, walk, drive a rover and explore forts and amphitheatres. The wallpaper behind these windows is a photo taken in it.',
          href: '/viyat',
          external: 'https://viyat.vercel.app',
          meta: ['Three.js · WebGL', 'Play in the browser'],
          icon: 'viyat',
        },
      ],
    }),
    [notes],
  );

  const list = rows[place];
  const cur = list[Math.min(sel, list.length - 1)];
  const openRow = (r?: Row) => r?.href && go(r.href);
  const places: { id: Place; label: string; icon: IconName }[] = [
    { id: 'projects', label: 'Projects', icon: 'files' },
    { id: 'work', label: 'Work', icon: 'work' },
    { id: 'notes', label: 'Notes', icon: 'notes' },
    { id: 'viyat', label: 'Viyat', icon: 'viyat' },
  ];

  return (
    <div className="@container flex h-full min-h-0">
      <nav
        aria-label="Places"
        className="hidden w-36 shrink-0 flex-col gap-0.5 border-r border-[var(--vos-line)] p-2 sm:flex"
      >
        <p className="px-2.5 pt-1 pb-1.5 font-mono text-[10.5px] tracking-[0.12em] text-[var(--vos-dim)]">
          PLACES
        </p>
        {places.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPlace(p.id);
              setSel(0);
            }}
            aria-current={place === p.id}
            className="vos-place flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px]"
          >
            <Icon name={p.icon} size={15} />
            {p.label}
            <span className="ml-auto font-mono text-[10.5px] text-[var(--vos-dim)]">
              {rows[p.id].length}
            </span>
          </button>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col @3xl:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* on a phone the places become tabs */}
          <div className="flex gap-1 overflow-x-auto border-b border-[var(--vos-line)] p-2 sm:hidden">
            {places.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPlace(p.id);
                  setSel(0);
                }}
                aria-current={place === p.id}
                className="vos-place shrink-0 rounded-md px-3 py-1.5 text-[13px]"
              >
                {p.label}
              </button>
            ))}
          </div>
          <ul
            key={place}
            role="listbox"
            aria-label={places.find((p) => p.id === place)?.label}
            tabIndex={0}
            aria-activedescendant={cur ? `row-${cur.key}` : undefined}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSel((s) => Math.min(list.length - 1, s + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSel((s) => Math.max(0, s - 1));
              } else if (e.key === 'Enter') openRow(cur);
            }}
            className="vos-swap min-h-0 flex-1 overflow-y-auto py-1 outline-none"
          >
            {list.length === 0 && (
              <li className="px-4 py-6 text-[13px] text-[var(--vos-dim)]">
                Nothing here yet.
              </li>
            )}
            {list.map((r, i) => (
              <li
                key={r.key}
                id={`row-${r.key}`}
                role="option"
                aria-selected={i === sel}
                onClick={() => setSel(i)}
                onDoubleClick={() => openRow(r)}
                className="vos-row mx-1.5 flex items-center gap-3 rounded-md px-3 py-2 text-[13.5px] @3xl:py-3"
              >
                <Icon name={r.icon} size={16} className="shrink-0 opacity-80" />
                <span className="w-36 shrink-0 truncate font-semibold @3xl:w-44">
                  {r.name}
                </span>
                <span className="vos-row-dim min-w-0 flex-1 truncate @3xl:line-clamp-2 @3xl:whitespace-normal">
                  {r.what}
                </span>
                {r.meta?.[0] && (
                  <span className="vos-row-dim hidden w-44 shrink-0 truncate text-right font-mono text-[11px] @5xl:block">
                    {r.meta[0]}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
        {cur && (
          <div
            key={cur.key}
            className="vos-swap shrink-0 border-t border-[var(--vos-line)] bg-[var(--vos-panel-2)] px-4 py-3 @3xl:w-[clamp(18rem,32cqw,26rem)] @3xl:overflow-y-auto @3xl:border-t-0 @3xl:border-l @3xl:p-5"
          >
            {cur.cover && (
              <span className="mb-4 hidden aspect-[16/10] overflow-hidden rounded-lg border border-[var(--vos-line)] @3xl:block">
                <img
                  src={`/projects/cover-${cur.cover}-day-1200.webp`}
                  alt=""
                  className="h-full w-full object-cover dark:hidden"
                />
                <img
                  src={`/projects/cover-${cur.cover}-dusk-1200.webp`}
                  alt=""
                  className="hidden h-full w-full object-cover dark:block"
                />
              </span>
            )}
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 @3xl:flex-col @3xl:items-start">
              <p className="text-[14px] font-semibold @3xl:text-[19px] @3xl:[font-family:var(--font-display)]">
                {cur.name}
              </p>
              {cur.meta?.map((m) => (
                <span
                  key={m}
                  className="font-mono text-[11px] text-[var(--vos-dim)]"
                >
                  {m}
                </span>
              ))}
            </div>
            <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-[var(--vos-dim)] @3xl:mt-2 @3xl:line-clamp-none @3xl:text-[13.5px] @3xl:leading-relaxed">
              {cur.what}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {cur.href && (
                <button
                  type="button"
                  onClick={() => openRow(cur)}
                  className="vos-btn vos-btn-acc"
                >
                  Open
                </button>
              )}
              {cur.external && (
                <a
                  href={cur.external}
                  target="_blank"
                  rel="noreferrer"
                  className="vos-btn"
                >
                  Play ↗
                </a>
              )}
              {cur.links?.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="vos-btn"
                >
                  {l.label} ↗
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
