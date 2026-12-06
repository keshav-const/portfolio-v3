import Container from '@/components/common/Container';
import PageHero, { PageSheet } from '@/components/common/PageHero';
import ContactForm from '@/components/contact/ContactForm';
import { contactConfig } from '@/config/Contact';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  ...getMetadata('/contact'),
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

export default function ContactPage() {
  return (
    <main>
      <PageHero
        image="contact"
        eyebrow="Contact"
        title={contactConfig.title}
        text={contactConfig.description}
      />
      <PageSheet>
        <Container className="pt-8 pb-16">
          <div className="mx-auto max-w-2xl">
            <ContactForm />
          </div>
        </Container>
      </PageSheet>
    </main>
  );
}
