import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** robots.txt: crawlers and named AI answer engines may read the site and llms.txt, but not the API. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/api/" },
      // AI search and answer engines are welcome to read the page and /llms.txt, but not the API.
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "Google-Extended",
          "ClaudeBot",
          "Claude-SearchBot",
          "PerplexityBot",
          "Applebot-Extended",
        ],
        allow: ["/", "/llms.txt"],
        disallow: "/api/",
      },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
