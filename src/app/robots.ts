import type { MetadataRoute } from "next";
import { getCanonicalSiteUrl, isNonProductionDeployment } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getCanonicalSiteUrl();

  // Never allow indexing on Vercel Preview or Development environments
  if (isNonProductionDeployment()) {
    return {
      rules: [
        {
          userAgent: "*",
          disallow: "/",
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/ar", "/en", "/og/"],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/ar/order/success",
          "/en/order/success",
          "/ar/track",
          "/en/track",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
