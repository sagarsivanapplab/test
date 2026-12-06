import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // server-only throws outside a React Server Component bundle; make it a no-op in tests.
    alias: { "server-only": path.resolve("tests/empty.ts") },
  },
  test: { environment: "node" },
});
