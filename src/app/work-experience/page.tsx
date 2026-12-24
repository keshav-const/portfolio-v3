import { Page, PageHead } from '@/components/os/Shell';
import { experiences } from '@/config/Experience';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { Metadata } from 'next';

export const metadata: Metadata = getMetadata('/work-experience');

export default function WorkExperiencePage() {
  return (
    <Page>
      <PageHead eyebrow="Experience" title="Experience" lede="Where I have worked, what I did there, and what it changed." />
      {experiences.length === 0 ? (
        <p className="border-border text-muted-foreground border-[1.5px] border-dashed p-6 font-mono text-[13px]">
          [Placeholder] Roles go here once the resume is in.
        </p>
      ) : (
        <ol className="border-border border-t-[1.5px]">
          {experiences.map((e, i) => (
            <li key={e.company + e.startDate} className="border-border grid grid-cols-[2.5rem_1fr] gap-x-4 border-b-[1.5px] py-8">
              <span className="text-muted-foreground pt-1 font-mono text-[12px]">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <p className="text-muted-foreground font-mono text-[11px] tracking-[0.18em] uppercase">
                  {e.startDate} — {e.endDate} · {e.location}
                </p>
                <h2 className="serif mt-1 text-[2rem] leading-none tracking-tight">{e.company}</h2>
                <p className="mt-2 font-mono text-[12.5px]">{e.position}</p>
                <ul className="serif mt-4 space-y-2 text-[1.08rem] leading-relaxed">
                  {e.description.map((d) => (
                    <li key={d}>{d.replace(/\*/g, '')}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Page>
  );
}
