import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import unicorn from "eslint-plugin-unicorn";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  unicorn.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
    rules: {
      "@typescript-eslint/no-deprecated": "error",
      curly: ["error", "all"],
      "no-restricted-syntax": [
        "error",
        {
          selector: "PropertyDefinition[accessibility='private']",
          message: "Use ECMAScript #private fields instead of TypeScript private fields.",
        },
        {
          selector: "MethodDefinition[accessibility='private']",
          message: "Use ECMAScript #private methods instead of TypeScript private methods.",
        },
        {
          selector: "TSParameterProperty[accessibility='private']",
          message: "Use an ECMAScript #private field instead of a TypeScript private parameter property.",
        },
      ],
    },
  },
  {
    files: ["packages/auth/src/**/*.{ts,tsx}", "apps/web/src/auth.ts", "apps/web/src/auth/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: "Read environment configuration through @taskmigo/config/server.",
        },
      ],
    },
  },
  {
    files: ["apps/web/src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@taskmigo/auth",
              message: "Application code must use the @/auth facade.",
            },
            {
              name: "@taskmigo/auth/openid-client",
              message: "Application code must use the @/auth facade.",
            },
            {
              name: "@taskmigo/config/server",
              message: "Application code must use the @/auth facade instead of auth configuration internals.",
            },
          ],
          patterns: [
            {
              group: [
                "@taskmigo/shadcn",
                "@taskmigo/shadcn/*",
                "**/shadcn/**",
                "@base-ui/react",
                "@base-ui/react/*",
                "radix-ui",
                "@radix-ui/*",
              ],
              message: "Applications must use the @taskmigo/ui public API.",
            },
            {
              group: ["@/auth/*", "**/auth/runtime"],
              message: "Import authentication through @/auth; runtime internals are composition-only.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/**/*.{ts,tsx}", "packages/**/*.{ts,tsx}"],
    ignores: ["apps/web/src/app/**", "packages/ui/**", "packages/shadcn/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@taskmigo/shadcn",
                "@taskmigo/shadcn/*",
                "**/shadcn/**",
                "@base-ui/react",
                "@base-ui/react/*",
                "radix-ui",
                "@radix-ui/*",
              ],
              message: "Applications must use the @taskmigo/ui public API.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["radix-ui", "@radix-ui/*"],
              message: "Use Shadcn Base UI; Radix is prohibited.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/**/*.{ts,tsx}", "packages/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='asChild']",
          message: "Use Base UI render for interactive composition and button variants for semantic links.",
        },
        {
          selector: "PropertyDefinition[accessibility='private']",
          message: "Use ECMAScript #private fields instead of TypeScript private fields.",
        },
        {
          selector: "MethodDefinition[accessibility='private']",
          message: "Use ECMAScript #private fields instead of TypeScript private methods.",
        },
        {
          selector: "TSParameterProperty[accessibility='private']",
          message: "Use an ECMAScript #private field instead of a TypeScript private parameter property.",
        },
      ],
    },
  },
  {
    settings: { next: { rootDir: "apps/web/" } },
  },
  globalIgnores([
    "packages/shadcn/src/components/**",
    "**/.next/**",
    "coverage/**",
    "out/**",
    "build/**",
    "**/dist/**",
    "**/next-env.d.ts",
  ]),
]);
