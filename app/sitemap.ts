import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** sitemap.xml with the canonical home page. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE.url, lastModified: new Date(), changeFrequency: "hourly", priority: 1 }];
}
