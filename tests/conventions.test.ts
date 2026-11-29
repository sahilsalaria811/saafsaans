/**
 * @fileoverview Architecture rules, checked on every run so they cannot drift. Each test reads the source files
 * and fails with the offending paths.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");

/** Every .ts and .tsx file under a folder, as paths relative to the repo root. */
function sources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(ROOT, dir))) {
    const path = join(dir, name);
    if (statSync(join(ROOT, path)).isDirectory()) out.push(...sources(path));
    else if (/\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const APP = sources("app");
const COMPONENTS = sources("components");
const LIB = sources("lib");
const ALL = [...APP, ...COMPONENTS, ...LIB];

/** lib modules that run only on the server: network calls, the model client, secrets. */
const SERVER_ONLY = ["air", "assistant", "gemini", "geocode", "http", "pledges", "prompts", "rulesPlan", "upstream"];

describe("layers", () => {
  it("lib never imports UI or route code", () => {
    const offenders = LIB.filter((f) => /from "(@\/(components|app)|\.\.\/(components|app))/.test(read(f)));
    expect(offenders).toEqual([]);
  });

  it("UI code imports server-only modules for their types alone, so no server code or secret reaches the browser", () => {
    const pattern = new RegExp(`^import (?!type )[^;]*from "@/lib/(${SERVER_ONLY.join("|")})";`, "m");
    expect(COMPONENTS.filter((f) => pattern.test(read(f)))).toEqual([]);
  });

  it("only the configuration modules read environment variables", () => {
    const readers = ALL.filter((f) => read(f).includes("process.env")).map((f) => relative(ROOT, join(ROOT, f)));
    expect(readers.sort()).toEqual(["lib/air.ts", "lib/gemini.ts", "lib/geocode.ts", "lib/site.ts"]);
  });

  it("every API route except the health probe goes through the shared handler (rate limits, CSRF guard, safe errors)", () => {
    const routes = APP.filter((f) => f.endsWith("route.ts") && !f.includes("health"));
    expect(routes.length).toBeGreaterThan(4);
    expect(routes.filter((f) => !read(f).includes("handle("))).toEqual([]);
  });
});

describe("conventions", () => {
  it("uses named exports; default exports only where Next.js requires them", () => {
    const defaults = [...COMPONENTS, ...LIB].filter((f) => /^export default /m.test(read(f)));
    expect(defaults).toEqual([]);
  });

  it("injects raw HTML in one place only: the escaped JSON-LD on the page", () => {
    const files = ALL.filter((f) => read(f).includes("dangerouslySetInnerHTML"));
    expect(files).toEqual(["app/page.tsx"]);
    expect(read("app/page.tsx")).toMatch(/replace\(\/<\/g, "\\\\u003c"\)/);
  });

  it("documents every export with a comment directly above it", () => {
    const missing: string[] = [];
    for (const file of ALL) {
      const lines = read(file).split("\n");
      lines.forEach((line, i) => {
        if (!/^export (async )?(function|const|interface|class|type|default)/.test(line)) return;
        const above = lines
          .slice(0, i)
          .reverse()
          .find((l) => l.trim() !== "");
        if (!above || !/(\*\/|^\s*\/\/)/.test(above)) missing.push(`${file}:${i + 1}`);
      });
    }
    expect(missing).toEqual([]);
  });

  it("keeps every source file small enough to read in one sitting", () => {
    const long = ALL.filter((f) => read(f).split("\n").length > 300);
    expect(long).toEqual([]);
  });
});
