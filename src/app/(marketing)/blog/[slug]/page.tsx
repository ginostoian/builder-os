import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleLayout } from "@/components/blog/article-layout";
import { ARTICLE_BODIES } from "@/components/blog/articles";
import { BLOG_ARTICLES, blogArticlePath, findBlogArticle } from "@/lib/content/articles";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const article = findBlogArticle((await params).slug);
  if (!article) return {};
  const meta = pageMetadata({ title: article.seoTitle, description: article.description, path: blogArticlePath(article.slug), type: "article" });
  const image = { url: article.hero.src, width: article.hero.width, height: article.hero.height, alt: article.hero.alt };
  return {
    ...meta,
    keywords: article.keywords,
    authors: [{ name: article.author.name }],
    openGraph: { ...meta.openGraph, type: "article", publishedTime: article.published, modifiedTime: article.modified, authors: [article.author.name], images: [image] },
    twitter: { ...meta.twitter, images: [image] },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = findBlogArticle(slug);
  const Body = ARTICLE_BODIES[slug];
  if (!article || !Body) notFound();
  return (
    <ArticleLayout article={article}>
      <Body />
    </ArticleLayout>
  );
}
