import { projects } from '@/config/Projects';
import { Link } from 'next-view-transitions';
import React from 'react';

import Section from '../common/Section';
import SectionHeading from '../common/SectionHeading';
import { ProjectList } from '../projects/ProjectList';

export default function Projects() {
  const featured = projects.filter((p) => p.featured);
  return (
    <Section id="work">
      <SectionHeading
        subHeading="Selected work"
        heading="Things I've built"
        text="Pipelines, agents and the APIs behind them. Every description here was written from the code, and each one links to it."
      />
      <ProjectList className="mt-10" projects={featured} leadFirst />
      <Link
        href="/projects"
        className="bg-card border-border shadow-soft mt-6 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-transform hover:-translate-y-0.5"
      >
        All projects ({projects.length}) →
      </Link>
    </Section>
  );
}
