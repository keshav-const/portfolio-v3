import Desktop from '@/components/vos/Desktop';
import { getPublishedBlogPosts } from '@/lib/blog';

// The chat assistant needs a server-side key. The key never reaches the browser: this only tells the Terminal
// whether plain questions can be answered.
const chatEnabled = Boolean(process.env.GEMINI_API_KEY);

export default function page() {
  const notes = getPublishedBlogPosts().map((p) => ({ slug: p.slug, title: p.frontmatter.title, date: p.frontmatter.date }));
  return <Desktop chatEnabled={chatEnabled} notes={notes} />;
}
