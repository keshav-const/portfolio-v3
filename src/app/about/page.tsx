import { Page, PageHead } from '@/components/os/Shell';
import { about, lanes } from '@/config/About';
import { siteConfig } from '@/config/Meta';
import { heroConfig } from '@/config/Hero';
import { Metadata } from 'next';
import { Link } from 'next-view-transitions';

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: 'About · Keshav Laddha',
  description: about.description,
};

export default function AboutPage() {
  return (
    <Page>
      <PageHead eyebrow="About" title="About" lede={about.description} />
      <div className="serif space-y-5 text-[1.2rem] leading-[1.6]">
        {about.bio.map((b) => (
          <p key={b} className={b.startsWith('[') ? 'border-border text-muted-foreground border-[1.5px] border-dashed p-4 font-mono text-[13px]' : ''}>
            {b}
          </p>
        ))}
      </div>

      <section className="mt-16">
        <h2 className="text-muted-foreground mb-6 font-mono text-[11.5px] tracking-[0.2em] uppercase">Three roles, one way of working</h2>
        <ol className="space-y-5">
          {lanes.map((l) => (
            <li key={l.no} className="win p-6">
              <p className="text-signal-ink font-mono text-[12px] font-semibold">{l.no}</p>
              <h3 className="serif mt-1 text-[2rem] leading-none tracking-tight">{l.title}</h3>
              <p className="serif text-muted-foreground mt-2 text-[1.1rem] italic">{l.line}</p>
              <ul className="mt-4 space-y-2 font-mono text-[13px]">
                {l.points.map((pt) => (
                  <li key={pt} className="flex gap-3">
                    <span aria-hidden className="bg-signal mt-[0.55em] size-1.5 shrink-0" />
                    {pt}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <h2 className="text-muted-foreground mb-3 font-mono text-[11.5px] tracking-[0.2em] uppercase">Usual tools</h2>
        <p className="font-mono text-[13px] leading-relaxed">{heroConfig.stack.join('  ·  ')}</p>
        <p className="mt-10 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[13px] font-semibold">
          <Link href="/projects" className="underline underline-offset-4">See the projects →</Link>
          <Link href="/contact" className="underline underline-offset-4">Get in touch →</Link>
        </p>
      </section>
    </Page>
  );
}
