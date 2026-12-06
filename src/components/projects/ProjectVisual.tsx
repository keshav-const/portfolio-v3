import { type ProjectVisual as Visual } from '@/types/project';

/*
 * The picture on a project card: a crop of the river landscape (the evening grade in dark mode) with the work
 * standing in it. Live sites appear as screenshots in a browser frame; projects with nothing live show the
 * repository's real folder layout in an editor window. The frames sit on the bottom edge and rise a little on
 * hover. Files come from tools/projects/make.mjs.
 */

function Picture({ base, className, alt = '' }: { base: string; className?: string; alt?: string }) {
  return (
    <picture>
      <source type="image/avif" srcSet={`${base}-640.avif 640w, ${base}-1200.avif 1200w`} sizes="(min-width: 768px) 560px, 92vw" />
      <img src={`${base}-1200.webp`} alt={alt} loading="lazy" decoding="async" className={className} />
    </picture>
  );
}

function BrowserFrame({ src, host, className }: { src: string; host: string; className: string }) {
  return (
    <div
      className={`absolute overflow-hidden rounded-t-xl border border-b-0 border-black/10 bg-[#fbf8ef] shadow-[0_18px_50px_-12px_rgba(10,25,12,0.55)] transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-1.5 dark:border-white/10 dark:bg-[#1a241d] ${className}`}
    >
      <div className="flex items-center gap-2 px-3 py-[0.45rem]">
        <span className="flex gap-1" aria-hidden>
          <i className="size-[7px] rounded-full bg-black/15 dark:bg-white/20" />
          <i className="size-[7px] rounded-full bg-black/15 dark:bg-white/20" />
          <i className="size-[7px] rounded-full bg-black/15 dark:bg-white/20" />
        </span>
        <span className="text-muted-foreground truncate rounded-full bg-black/[0.05] px-2.5 py-0.5 font-mono text-[10px] dark:bg-white/[0.07]">
          {host}
        </span>
      </div>
      <Picture
        base={`/projects/shot-${src}`}
        alt={`Screenshot of ${host}`}
        className="block aspect-[16/10] w-full object-cover object-top dark:brightness-[0.82]"
      />
    </div>
  );
}

function EditorWindow({ repo, lines }: { repo: string; lines: string[] }) {
  return (
    <div className="absolute inset-x-[9%] -bottom-[2%] overflow-hidden pb-4 rounded-t-xl border border-b-0 border-white/10 bg-[#101a13]/95 shadow-[0_18px_50px_-12px_rgba(10,25,12,0.6)] transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-1.5">
      <div className="flex items-center gap-2 border-b border-white/[0.07] px-3 py-[0.45rem]">
        <span className="flex gap-1" aria-hidden>
          <i className="size-[7px] rounded-full bg-white/20" />
          <i className="size-[7px] rounded-full bg-white/20" />
          <i className="size-[7px] rounded-full bg-white/20" />
        </span>
        <span className="truncate font-mono text-[10px] text-[#c9d6c8]/70">{repo}</span>
      </div>
      <ol className="px-1 py-2.5 font-mono text-[10.5px] leading-[1.7] sm:text-[11.5px]" aria-label={`Folders in ${repo}`}>
        {lines.map((l, i) => {
          const indent = l.length - l.trimStart().length;
          const text = l.trim();
          const dir = text.endsWith('/');
          return (
            <li key={i} className="flex">
              <span aria-hidden className="w-7 shrink-0 pr-3 text-right text-white/20 select-none">
                {i + 1}
              </span>
              <span
                className={`truncate whitespace-pre ${dir ? 'text-[#9fd49a]' : 'text-[#d9e4d8]/80'}`}
                style={{ paddingLeft: `${indent * 0.55}em` }}
              >
                {text}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ProjectVisual({ visual, className = '' }: { visual: Visual; className?: string }) {
  const { cover, shots, tree } = visual;
  return (
    <div className={`relative isolate overflow-hidden rounded-[1.25rem] ${className}`}>
      <div aria-hidden className="absolute inset-0 -z-10">
        <Picture base={`/projects/cover-${cover}-day`} className="h-full w-full object-cover dark:hidden" />
        <Picture base={`/projects/cover-${cover}-dusk`} className="hidden h-full w-full object-cover dark:block" />
      </div>
      {shots && shots.length === 1 && (
        <BrowserFrame {...shots[0]} className="inset-x-[8%] -bottom-[3%]" />
      )}
      {shots && shots.length > 1 && (
        <>
          <BrowserFrame {...shots[0]} className="left-[5%] w-[72%] bottom-[16%]" />
          <BrowserFrame {...shots[1]} className="right-[5%] w-[50%] -bottom-[3%]" />
        </>
      )}
      {tree && <EditorWindow {...tree} />}
    </div>
  );
}
