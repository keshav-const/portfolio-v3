import Container from '@/components/common/Container';
import PageHero, { PageSheet } from '@/components/common/PageHero';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { resumeConfig } from '@/config/Resume';
import { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  ...getMetadata('/resume'),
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
  },
};

export default function ResumePage() {
  return (
    <main>
      <PageHero
        image="resume"
        eyebrow="Résumé"
        title="Résumé"
        text="Experience, education and skills on one page."
      />
      <PageSheet>
        <Container className="pt-8 pb-16">
          <div className="space-y-8">
            <div className="mx-auto max-w-2xl">
              {resumeConfig.url ? (
                <iframe
                  src={resumeConfig.url}
                  title="Résumé"
                  className="shadow-soft min-h-screen w-full rounded-2xl border"
                ></iframe>
              ) : (
                <p className="border-border text-muted-foreground rounded-2xl border border-dashed p-6 text-center font-mono text-sm">
                  [Placeholder] The résumé will be added here.
                </p>
              )}
            </div>
          </div>
        </Container>
      </PageSheet>
    </main>
  );
}
