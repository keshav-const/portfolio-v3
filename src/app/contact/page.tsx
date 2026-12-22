import ContactForm from '@/components/contact/ContactForm';
import { Page, PageHead } from '@/components/os/Shell';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { Metadata } from 'next';

export const metadata: Metadata = getMetadata('/contact');

export default function ContactPage() {
  return (
    <Page>
      <PageHead eyebrow="Contact" title="Let's talk" lede="Roles, projects or a question about something I built. I read everything that comes in." />
      <div className="win">
        <ContactForm />
      </div>
    </Page>
  );
}
