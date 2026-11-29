import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { FAQ, NAV, SITE } from "@/lib/site";

describe("SEO files", () => {
  it("robots lets crawlers and AI answer engines read the site but not the API", () => {
    const { rules, sitemap: map } = robots();
    const list = Array.isArray(rules) ? rules : [rules];
    expect(list.every((r) => r.disallow === "/api/")).toBe(true);
    const agents = list.flatMap((r) => (Array.isArray(r.userAgent) ? r.userAgent : [r.userAgent]));
    expect(agents).toEqual(expect.arrayContaining(["*", "GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]));
    expect(map).toBe(`${SITE.url}/sitemap.xml`);
  });

  it("sitemap lists the canonical home page", () => {
    const [home] = sitemap();
    expect(home.url).toBe(SITE.url);
    expect(home.lastModified).toBeInstanceOf(Date);
  });

  it("manifest is installable with both icons", () => {
    const m = manifest();
    expect(m.short_name).toBe("SaafSaans");
    expect(m.start_url).toBe("/");
    expect(m.icons?.map((i) => i.src)).toEqual(["/icon.svg", "/apple-icon.png"]);
  });

  it("site copy stays within search snippet limits and the FAQ is complete", () => {
    expect(SITE.title.length).toBeLessThanOrEqual(70);
    expect(SITE.description.length).toBeLessThanOrEqual(170);
    expect(SITE.url).not.toMatch(/\/$/);
    expect(FAQ.length).toBeGreaterThanOrEqual(5);
    for (const item of FAQ) expect(item.q.endsWith("?") && item.a.length > 40).toBe(true);
    expect(NAV.map((n) => n.id)).toEqual(["air", "forecast", "plan", "impact", "faq"]);
  });
});
