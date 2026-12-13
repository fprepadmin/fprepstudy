import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo-fetch";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/courses", "/exams", "/materials"],
        disallow: ["/admin", "/api/upload"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
