import type { MetadataRoute } from "next";
import { getCanonicalSiteUrl } from "@/lib/seo";
import { getPublishedPortfolioItems } from "@/features/portfolio/portfolio-data";

const STATIC_PUBLIC_PATHS = [
  { path: "", changeFrequency: "weekly" as const, priorityAr: 1.0, priorityEn: 0.9 },
  { path: "/works", changeFrequency: "weekly" as const, priorityAr: 0.85, priorityEn: 0.8 },
  { path: "/portfolio", changeFrequency: "weekly" as const, priorityAr: 0.8, priorityEn: 0.75 },
  { path: "/pricing", changeFrequency: "weekly" as const, priorityAr: 0.85, priorityEn: 0.8 },
  { path: "/order", changeFrequency: "weekly" as const, priorityAr: 0.9, priorityEn: 0.85 },
  { path: "/how-it-works", changeFrequency: "monthly" as const, priorityAr: 0.75, priorityEn: 0.7 },
  { path: "/about", changeFrequency: "monthly" as const, priorityAr: 0.7, priorityEn: 0.65 },
  { path: "/faq", changeFrequency: "monthly" as const, priorityAr: 0.7, priorityEn: 0.65 },
  { path: "/contact", changeFrequency: "monthly" as const, priorityAr: 0.7, priorityEn: 0.65 },
  { path: "/privacy", changeFrequency: "yearly" as const, priorityAr: 0.4, priorityEn: 0.4 },
  { path: "/terms", changeFrequency: "yearly" as const, priorityAr: 0.4, priorityEn: 0.4 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getCanonicalSiteUrl();
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const route of STATIC_PUBLIC_PATHS) {
    const arUrl = `${baseUrl}/ar${route.path}`;
    const enUrl = `${baseUrl}/en${route.path}`;

    entries.push({
      url: arUrl,
      lastModified,
      changeFrequency: route.changeFrequency,
      priority: route.priorityAr,
      alternates: {
        languages: {
          ar: arUrl,
          en: enUrl,
        },
      },
    });

    entries.push({
      url: enUrl,
      lastModified,
      changeFrequency: route.changeFrequency,
      priority: route.priorityEn,
      alternates: {
        languages: {
          ar: arUrl,
          en: enUrl,
        },
      },
    });
  }

  // Include published public portfolio case studies dynamically
  try {
    const portfolioItems = await getPublishedPortfolioItems();
    for (const item of portfolioItems) {
      if (!item.slug) continue;
      const arUrl = `${baseUrl}/ar/portfolio/${encodeURIComponent(item.slug)}`;
      const enUrl = `${baseUrl}/en/portfolio/${encodeURIComponent(item.slug)}`;

      entries.push({
        url: arUrl,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.75,
        alternates: { languages: { ar: arUrl, en: enUrl } },
      });
      entries.push({
        url: enUrl,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.7,
        alternates: { languages: { ar: arUrl, en: enUrl } },
      });
    }
  } catch {
    // Non-blocking fallback: static public pages still index cleanly
  }

  return entries;
}
