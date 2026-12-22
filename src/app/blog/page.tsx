import { Page, PageHead } from '@/components/os/Shell';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { getPublishedBlogPosts } from '@/lib/blog';
import { Metadata } from 'next';
import { Link } from 'next-view-transitions';

export const metadata: Metadata = getMetadata('/blog');

export default function NotesPage() {
  const posts = getPublishedBlogPosts();
  return (
    <Page>
      <PageHead eyebrow={`Notes · ${posts.length}`} title="Notes" lede="Working notes from the projects: what broke, what I tried, and what stuck." />
      {posts.length === 0 ? (
        <p className="border-border text-muted-foreground border-[1.5px] border-dashed p-6 font-mono text-[13px]">
          No notes yet. The first ones are being written.
        </p>
      ) : (
        <ol className="border-border border-t-[1.5px]">
          {posts.map((post) => (
            <li key={post.slug} className="border-border border-b-[1.5px]">
              <Link href={`/blog/${post.slug}`} className="group block py-7">
                <span className="text-muted-foreground block font-mono text-[11px] tracking-[0.18em] uppercase">{post.frontmatter.date}</span>
                <span className="serif mt-1 block text-[1.9rem] leading-tight group-hover:underline group-hover:underline-offset-[6px]">
                  {post.frontmatter.title}
                </span>
                <span className="serif text-muted-foreground mt-2 block text-[1.08rem]">{post.frontmatter.description}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Page>
  );
}
