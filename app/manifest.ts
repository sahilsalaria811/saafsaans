import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Web app manifest, so the site can be installed with its name, colours and icons. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE.name}: Urban Air Quality Assistant`,
    short_name: SITE.name,
    description: SITE.description,
    start_url: "/",
    display: "standalone",
    background_color: "#f3f5f4",
    theme_color: "#0a6b54",
    lang: "en-IN",
    categories: ["health", "weather", "lifestyle"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
