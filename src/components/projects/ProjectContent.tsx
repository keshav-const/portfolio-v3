import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ProjectCaseStudyFrontmatter } from '@/types/project';
import rehypeHighlight from '@shikijs/rehype';
import { MDXRemote } from 'next-mdx-remote/rsc';
import { Link } from 'next-view-transitions';
import Image from 'next/image';

import Github from '../svgs/Github';
import Website from '../svgs/Website';
import { ProjectComponents } from './ProjectComponents';

interface ProjectContentProps {
  frontmatter: ProjectCaseStudyFrontmatter;
  content: string;
}

export function ProjectContent({ frontmatter, content }: ProjectContentProps) {
  const {
    title,
    description,
    image,
    technologies,
    github,
    live,
    timeline,
    role,
    team,
    status,
    challenges,
    learnings,
  } = frontmatter;

  const statusVariant =
    status === 'completed'
      ? 'default'
      : status === 'in-progress'
        ? 'secondary'
        : 'outline';

  return (
    <article className="mx-auto max-w-3xl">
      {/* Hero Section */}
      <header className="mb-8 space-y-6">
        {image && (
          <div className="shadow-lift relative aspect-video overflow-hidden rounded-2xl">
            <Image src={image} alt={title} fill className="object-cover" priority />
          </div>
        )}

        <div className="space-y-4">
          {/* Project Status and Technologies */}
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant={statusVariant} className="text-sm">
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Badge>
            {technologies.slice(0, 3).map((tech) => (
              <Badge key={tech} variant="outline" className="text-xs">
                {tech}
              </Badge>
            ))}
            {technologies.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{technologies.length - 3} more
              </Badge>
            )}
          </div>

          <h1 className="display text-5xl leading-none lg:text-6xl">
            {title}
          </h1>

          <p className="text-muted-foreground text-xl">{description}</p>

          {/* Project Meta Information */}
          <div className="bg-card shadow-soft grid gap-4 rounded-2xl border p-4 sm:grid-cols-3">
            {timeline && (
              <div>
                <h5 className="text-muted-foreground text-sm font-semibold">
                  Timeline
                </h5>
                <p className="text-sm">{timeline}</p>
              </div>
            )}
            <div>
              <h5 className="text-muted-foreground text-sm font-semibold">
                Role
              </h5>
              <p className="text-sm">{role}</p>
            </div>
            {team && (
              <div>
                <h5 className="text-muted-foreground text-sm font-semibold">
                  Team
                </h5>
                <p className="text-sm">{team}</p>
              </div>
            )}
            <div>
              <h5 className="text-muted-foreground text-sm font-semibold">
                Status
              </h5>
              <Badge variant={statusVariant} className="text-xs">
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Badge>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            {live && (
              <Button
                asChild
                track={{
                  name: 'external_link_click',
                  data: {
                    url: live,
                    text: 'Live Demo',
                    location: 'project_detail',
                  },
                }}
              >
                <Link
                  href={live}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2"
                >
                  <Website className="size-4" />
                  Live Demo
                </Link>
              </Button>
            )}
            {github && (
              <Button
                variant="outline"
                asChild
                track={{
                  name: 'external_link_click',
                  data: {
                    url: github,
                    text: 'Source Code',
                    location: 'project_detail',
                  },
                }}
              >
                <Link
                  href={github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2"
                >
                  <Github className="size-4" />
                  Source Code
                </Link>
              </Button>
            )}
          </div>
        </div>

        <Separator />
      </header>

      {/* Technology Stack */}
      <div className="mb-8">
        <div className="bg-muted/20 rounded-lg border p-4">
          <h3 className="mb-3 text-lg font-semibold">Technology Stack</h3>
          <div className="flex flex-wrap gap-2">
            {technologies.map((tech) => (
              <div
                key={tech}
                className="bg-muted/50 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium"
              >
                <span>{tech}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Challenges and Learnings */}
      {(challenges?.length || learnings?.length) && (
        <div className="mb-8 grid gap-6 md:grid-cols-2">
          {challenges && challenges.length > 0 && (
            <div className="bg-card border-border shadow-soft rounded-2xl border p-5">
              <h3 className="mb-3 font-serif text-xl font-medium">
                Key Challenges
              </h3>
              <ul className="space-y-2">
                {challenges.map((challenge, index) => (
                  <li
                    key={index}
                    className="text-muted-foreground flex items-start gap-2 text-[15px]"
                  >
                    <span className="bg-citrus mt-2 block size-1.5 shrink-0 rounded-full" />
                    {challenge}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {learnings && learnings.length > 0 && (
            <div className="bg-card border-border shadow-soft rounded-2xl border p-5">
              <h3 className="mb-3 font-serif text-xl font-medium">
                Key Learnings
              </h3>
              <ul className="space-y-2">
                {learnings.map((learning, index) => (
                  <li
                    key={index}
                    className="text-muted-foreground flex items-start gap-2 text-[15px]"
                  >
                    <span className="bg-mint mt-2 block size-1.5 shrink-0 rounded-full" />
                    {learning}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="prose prose-neutral dark:prose-invert max-w-none">
        <MDXRemote
          source={content}
          components={ProjectComponents}
          options={{
            mdxOptions: {
              rehypePlugins: [
                [
                  rehypeHighlight,
                  {
                    theme: 'github-dark',
                  },
                ],
              ],
            },
          }}
        />
      </div>
    </article>
  );
}
