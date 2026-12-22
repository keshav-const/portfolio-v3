import { Page, PageHead } from '@/components/os/Shell';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { resumeConfig } from '@/config/Resume';
import { Metadata } from 'next';

export const metadata: Metadata = getMetadata('/resume');

export default function ResumePage() {
  return (
    <Page>
      <PageHead eyebrow="Résumé" title="Résumé" lede="Experience, education and skills on one page." />
      {resumeConfig.url ? (
        <div className="win">
          <iframe src={resumeConfig.url} title="Résumé" className="block min-h-[80vh] w-full" />
        </div>
      ) : (
        <p className="border-border text-muted-foreground border-[1.5px] border-dashed p-6 font-mono text-[13px]">
          [Placeholder] The résumé will be added here.
        </p>
      )}
    </Page>
  );
}
