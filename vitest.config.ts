import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Tests que usan localStorage (zustand persist) deben incluir
    // `// @vitest-environment happy-dom` en la primera línea del archivo.
    alias: {
      "server-only": new URL("./tests/_shims/server-only.ts", import.meta.url).pathname,
    },
  },
  resolve: {
    alias: {
      "@": new URL("./", import.meta.url).pathname,
    },
  },
});
