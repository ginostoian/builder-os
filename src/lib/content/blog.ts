/**
 * Blog index content: the featured article, and the long-form articles in ./articles. Only posts that exist.
 */
import { FOUNDER } from "./founder";
import { BLOG_ARTICLES, blogArticlePath } from "./articles";

export const blogCategories = ["Quoting", "Getting paid", "Choosing software"] as const;
export type BlogCategory = (typeof blogCategories)[number];

export type Post = {
  category: BlogCategory;
  title: string;
  excerpt: string;
  author: string;
  date: string;
  read: string;
  image: string;
  href: string;
  cover: { src: string; alt: string };
};

export const featuredPost = {
  slug: "how-to-quote-a-kitchen-extension",
  category: "Quoting" as BlogCategory,
  title: "How to quote a kitchen extension without leaving money on the table",
  excerpt:
    "A line-by-line walkthrough of an example £35k extension quote: where firms under-price, how to show provisional sums, and the payment plan that protects your cash flow.",
  author: FOUNDER.name,
  authorInitials: FOUNDER.initials,
  authorRole: FOUNDER.role,
  date: "24 Sep 2026",
  longDate: "24 September 2026",
  read: "9 min read",
  image: "feature image · kitchen extension site",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-10-12" → "12 Oct 2026", the same on the server and in the browser. */
const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

const articlePosts: Post[] = BLOG_ARTICLES.map((a) => ({
  category: a.category,
  title: a.title,
  excerpt: a.excerpt,
  author: a.author.name,
  date: shortDate(a.published),
  read: `${a.readMins} min read`,
  image: a.hero.alt,
  href: blogArticlePath(a.slug),
  cover: { src: a.hero.src, alt: a.hero.alt },
}));

export const posts: Post[] = articlePosts;
