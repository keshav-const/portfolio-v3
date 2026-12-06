import PageHero, { PageSheet } from '@/components/common/PageHero';
import { ProjectBrowser } from '@/components/projects/ProjectBrowser';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { projects } from '@/config/Projects';
import { Metadata } from 'next';

export const metadata: Metadata = getMetadata('/projects');

export default function ProjectsPage() {
  return (
    <main>
      <PageHero
        image="projects"
        eyebrow={`Projects · ${projects.length}`}
        title="Everything worth showing"
        text="AI pipelines and agents, the backends behind them, and a few smaller builds. Descriptions are written from the code, not the READMEs."
      />
      <PageSheet className="px-4 pb-16">
        <div className="mx-auto max-w-5xl">
          <ProjectBrowser projects={projects} />
        </div>
      </PageSheet>
    </main>
  );
}
