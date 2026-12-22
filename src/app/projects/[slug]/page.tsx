import { ProjectComponents } from '@/components/projects/ProjectComponents';
import { PixelIcon } from '@/components/os/PixelIcon';
import { Page } from '@/components/os/Shell';
import { projectIcons } from '@/config/Desk';
import { siteConfig } from '@/config/Meta';
import { projects } from '@/config/Projects';
import { getProjectCaseStudyBySlug } from '@/lib/project';
import rehypeHighlight from '@shikijs/rehype';
import { Metadata } from 'next';
import { MDXRemote } from 'next-mdx-remote/rsc';
import { Link } from 'next-view-transitions';
import { notFound } from 'next/navigation';
import remarkGfm from 'remark-gfm';

/*
 * One page per project. The facts come from src/config/Projects.tsx; projects with a case study in
 * src/data/projects also get its long-form write-up underneath.
 */
type Props = { params: Promise<{ slug: string }> };

const slugOf = (href: string) => href.split('/').pop() as string;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: slugOf(p.projectDetailsPageSlug) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = projects.find((x) => slugOf(x.projectDetailsPageSlug) === slug);
  if (!p) return { title: 'Project not found' };
  const title = `${p.title} · Keshav Laddha`;
  return {
    metadataBase: new URL(siteConfig.url),
    title,
    description: p.description,
    openGraph: { title, description: p.description, images: [siteConfig.ogImage], type: 'article' },
    twitter: { card: 'summary_large_image', title, description: p.description, images: [siteConfig.ogImage] },
  };
}

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="key bg-card hover:bg-accent inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[12.5px] font-semibold">
      {children}
    </a>
  );
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const i = projects.findIndex((x) => slugOf(x.projectDetailsPageSlug) === slug);
  if (i < 0) notFound();
  const p = projects[i];
  const study = getProjectCaseStudyBySlug(slug);
  const prev = projects[i - 1];
  const next = projects[i + 1];
  const shots = p.visual?.shots ?? [];
  const tree = p.visual?.tree;

  return (
    <Page>
      <header className="mb-12">
        <p className="text-muted-foreground font-mono text-[11.5px] tracking-[0.2em] uppercase">
          {String(i + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')} · {p.kind}
        </p>
        <div className="mt-4 flex items-center gap-5">
          <span className="win grid size-16 shrink-0 place-items-center">
            <PixelIcon name={projectIcons[slug] ?? 'doc'} size={40} />
          </span>
          <h1 className="serif text-[clamp(3rem,8vw,4.6rem)] leading-[0.95] font-medium tracking-[-0.03em]">{p.title}</h1>
        </div>
        <p className="serif text-muted-foreground mt-6 text-[1.35rem] leading-[1.45] italic">{p.description}</p>
        <p className="text-muted-foreground mt-5 font-mono text-[12px]">{p.roles.join('  ·  ')}</p>
        {(p.live || p.github) && !p.parts && (
          <div className="mt-6 flex flex-wrap gap-3">
            {p.live && <Ext href={p.live}>Open it live ↗</Ext>}
            {p.github && <Ext href={p.github}>Read the code ↗</Ext>}
          </div>
        )}
      </header>

      {shots.length > 0 && (
        <div className={`mb-14 grid gap-5 ${shots.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {shots.map((s) => (
            <figure key={s.src} className="win">
              <figcaption className="win-title flex h-7 items-center gap-2 px-2 font-mono text-[11px]">
                <span className="box-btn size-3.5" aria-hidden />
                <span className="stripes h-2.5 flex-1" aria-hidden />
                <span className="truncate">{s.host}</span>
                <span className="stripes h-2.5 flex-1" aria-hidden />
              </figcaption>
              <picture>
                <source type="image/avif" srcSet={`/projects/shot-${s.src}-640.avif 640w, /projects/shot-${s.src}-1200.avif 1200w`} sizes="(min-width: 768px) 680px, 92vw" />
                <img src={`/projects/shot-${s.src}-1200.webp`} alt={`Screenshot of ${s.host}`} className="block aspect-[16/10] w-full object-cover object-top" loading="lazy" />
              </picture>
            </figure>
          ))}
        </div>
      )}
      {tree && (
        <figure className="win mb-14">
          <figcaption className="win-title flex h-7 items-center gap-2 px-2 font-mono text-[11px]">
            <span className="box-btn size-3.5" aria-hidden />
            <span className="stripes h-2.5 flex-1" aria-hidden />
            <span className="truncate">{tree.repo}</span>
            <span className="stripes h-2.5 flex-1" aria-hidden />
          </figcaption>
          <ol className="bg-[#14120e] py-3 font-mono text-[12px] leading-[1.75] text-[#e8dfca]" aria-label={`Folders in ${tree.repo}`}>
            {tree.lines.map((l, k) => {
              const pad = l.length - l.trimStart().length;
              const t = l.trim();
              return (
                <li key={k} className="flex">
                  <span className="w-9 shrink-0 pr-3 text-right text-[#e8dfca]/30 select-none">{k + 1}</span>
                  <span className={t.endsWith('/') ? 'text-[#f0a43a]' : ''} style={{ paddingLeft: `${pad * 0.6}em` }}>
                    {t}
                  </span>
                </li>
              );
            })}
          </ol>
        </figure>
      )}

      <section className="mb-14">
        <h2 className="text-muted-foreground mb-5 font-mono text-[11.5px] tracking-[0.2em] uppercase">What is in it</h2>
        <ul className="space-y-4">
          {p.highlights.map((h) => (
            <li key={h} className="serif flex gap-4 text-[1.15rem] leading-snug">
              <span aria-hidden className="bg-signal mt-[0.5em] size-2 shrink-0" />
              {h}
            </li>
          ))}
        </ul>
      </section>

      {p.parts && (
        <section className="mb-14">
          <h2 className="text-muted-foreground mb-5 font-mono text-[11.5px] tracking-[0.2em] uppercase">Parts · {p.parts.length} repositories</h2>
          <ol className="space-y-4">
            {p.parts.map((part, k) => (
              <li key={part.name} id={part.name.toLowerCase().replace(/\s+/g, '-')} className="win scroll-mt-16 p-5">
                <p className="text-muted-foreground font-mono text-[11px]">
                  Part {k + 1} · {part.lang}
                </p>
                <h3 className="serif mt-1 text-[1.7rem] leading-tight">{part.name}</h3>
                <p className="serif mt-2 text-[1.05rem] leading-relaxed">{part.what}</p>
                <p className="mt-4 flex flex-wrap gap-3">
                  {part.live && <Ext href={part.live}>Live ↗</Ext>}
                  {part.github && <Ext href={part.github}>Code ↗</Ext>}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="mb-14">
        <h2 className="text-muted-foreground mb-3 font-mono text-[11.5px] tracking-[0.2em] uppercase">Built with</h2>
        <p className="font-mono text-[13px] leading-relaxed">{p.stack.join('  ·  ')}</p>
      </section>

      {study && (
        <article className="case-prose border-border border-t-[1.5px] pt-12">
          <div className="text-muted-foreground mb-8 font-mono text-[11.5px] tracking-[0.2em] uppercase">The write-up</div>
          <MDXRemote
            source={study.content}
            components={ProjectComponents}
            options={{ mdxOptions: { remarkPlugins: [remarkGfm], rehypePlugins: [[rehypeHighlight, { theme: 'github-dark' }]] } }}
          />
        </article>
      )}

      <nav className="border-border mt-16 grid grid-cols-2 gap-4 border-t-[1.5px] pt-6 font-mono text-[12.5px]" aria-label="More projects">
        <span>
          {prev && (
            <Link href={prev.projectDetailsPageSlug} className="hover:text-signal-ink">
              <span className="text-muted-foreground block text-[11px]">← Previous</span>
              <span className="serif text-[1.4rem]">{prev.title}</span>
            </Link>
          )}
        </span>
        <span className="text-right">
          {next ? (
            <Link href={next.projectDetailsPageSlug} className="hover:text-signal-ink">
              <span className="text-muted-foreground block text-[11px]">Next →</span>
              <span className="serif text-[1.4rem]">{next.title}</span>
            </Link>
          ) : (
            <Link href="/projects" className="hover:text-signal-ink">
              <span className="text-muted-foreground block text-[11px]">All →</span>
              <span className="serif text-[1.4rem]">Projects</span>
            </Link>
          )}
        </span>
      </nav>
    </Page>
  );
}
