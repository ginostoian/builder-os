/**
 * Blog index content: the featured article, and the long-form articles in ./articles. Only posts that exist.
 */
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

/** The article at the top of the blog. */
export const featuredPost: Post = posts.find((p) => p.href === blogArticlePath("how-to-price-building-work")) ?? posts[0]!;
