import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    passWithNoTests: true, // ok até o primeiro módulo (companies) ganhar testes
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      exclude: ["**/*.schema.ts", "**/*.routes.ts", "src/server.ts", "drizzle.config.ts"],
    },
  },
});
