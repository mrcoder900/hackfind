import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = "https://YOUR-SITE.vercel.app";

  return [
    {
      url: siteUrl,
      lastModified: new Date(),
    },
  ];
}