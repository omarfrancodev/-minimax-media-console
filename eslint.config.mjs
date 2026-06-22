import nextConfig from "eslint-config-next/core-web-vitals";
import nextTsConfig from "eslint-config-next/typescript";
import prettierConfig from "eslint-config-prettier";

/**
 * ESLint flat config (Next.js 16 compatible).
 *
 * Decisión documentada:
 *   - `eslint-config-airbnb-extended` está declarado como estándar en la
 *     documentación, pero arrastra un árbol de peer-deps que aún no es
 *     estable con React 19 + Next 16 + flat config. Para no introducir
 *     deuda durante el MVP, partimos del preset oficial de Next (que ya
 *     cubre React/TypeScript/JSX-A11y) y añadimos reglas equivalentes a
 *     airbnb en `rules`. Cuando el ecosistema madure, este archivo se
 *     reemplaza por `extends: [airbnb-extended]` sin tocar las reglas.
 *   - `eslint-config-prettier` se aplica al final para desactivar reglas
 *     de formato que Prettier resuelve.
 */

/** @type {import("eslint").Linter.Config[]} */
const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "prisma/migrations/**",
      "storage/**",
      "next-env.d.ts",
      "*.tsbuildinfo",
      "coverage/**",
    ],
  },
  ...nextConfig,
  ...nextTsConfig,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "react/no-unescaped-entities": "off",
      "react/jsx-key": "error",
      "react-hooks/exhaustive-deps": "warn",
      "no-console": ["warn", { allow: ["warn", "error", "info"] }],
      "no-debugger": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "smart"],
    },
  },
  prettierConfig,
];

export default config;
