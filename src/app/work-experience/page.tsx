import Container from '@/components/common/Container';
import PageHero, { PageSheet } from '@/components/common/PageHero';
import { ExperienceList } from '@/components/experience/ExperienceList';
import { experiences } from '@/config/Experience';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { Metadata } from 'next';
import { Robots } from 'next/dist/lib/metadata/types/metadata-types';

export const metadata: Metadata = {
  ...getMetadata('/work-experience'),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  } as Robots,
};

export default function WorkExperiencePage() {
  return (
    <main>
      <PageHero
        image="work-experience"
        eyebrow="Experience"
        title="Work Experience"
        text="My work experiences across different companies and roles."
      />
      <PageSheet>
        <Container className="pt-8 pb-16">
          <div className="space-y-8">
            {/* Work Experiences */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-semibold">
                  All Experiences
                  {experiences.length > 0 && (
                    <span className="text-muted-foreground ml-2 text-sm font-normal">
                      ({experiences.length}{' '}
                      {experiences.length === 1 ? 'experience' : 'experiences'})
                    </span>
                  )}
                </h2>
              </div>

              <ExperienceList experiences={experiences} />
            </div>
          </div>
        </Container>
      </PageSheet>
    </main>
  );
}
