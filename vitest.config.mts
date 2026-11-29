import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  // Logic and route tests run in Node; component tests opt into jsdom with a `@vitest-environment jsdom` comment.
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.ts"],
      // The root layout loads fonts through next/font, which only runs inside the Next.js compiler;
      // `npm run build` exercises it instead.
      exclude: ["app/layout.tsx"],
      reporter: ["text-summary", "text"],
      // CI fails if coverage drops below these floors.
      thresholds: { lines: 95, statements: 93, functions: 92, branches: 83 },
    },
  },
});
