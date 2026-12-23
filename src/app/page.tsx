import Desktop from '@/components/vos/Desktop';
import { getPublishedBlogPosts } from '@/lib/blog';

export default function page() {
  const notes = getPublishedBlogPosts().map((p) => ({ slug: p.slug, title: p.frontmatter.title, date: p.frontmatter.date }));
  return <Desktop notes={notes} />;
}
