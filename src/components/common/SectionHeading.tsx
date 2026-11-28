import React from 'react';

interface SectionHeadingProps {
  subHeading: string;
  heading: string;
  text?: string;
  id?: string;
}

// A small leaf-green label, a serif heading, and an optional line of text under it.
export default function SectionHeading({ subHeading, heading, text, id }: SectionHeadingProps) {
  return (
    <div className="max-w-2xl">
      <p className="eyebrow flex items-center gap-2">
        <span aria-hidden className="bg-mint inline-block h-px w-6" />
        {subHeading}
      </p>
      <h2 id={id} className="display mt-2 text-[2.1rem] leading-[1.1] sm:text-[2.7rem]">
        {heading}
      </h2>
      {text && <p className="text-muted-foreground mt-3 text-base leading-relaxed sm:text-lg">{text}</p>}
    </div>
  );
}
