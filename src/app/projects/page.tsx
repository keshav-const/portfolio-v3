import { Page, PageHead } from '@/components/os/Shell';
import { ProjectIndex } from '@/components/os/ProjectIndex';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { projects } from '@/config/Projects';
import { Metadata } from 'next';

export const metadata: Metadata = getMetadata('/projects');

export default function ProjectsPage() {
  return (
    <Page>
      <PageHead
        eyebrow={`Projects · ${projects.length}`}
        title="Projects"
        lede="AI pipelines and agents, the backends behind them, and a few smaller builds. Every line here was written from the code, not the README."
      />
      <ProjectIndex projects={projects} />
    </Page>
  );
}
