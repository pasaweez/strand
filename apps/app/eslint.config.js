// ESLint for the dashboard, used only as a guardrail: UI comes from shadcn
// components (ADR 0008). No recommended rule sets; tests run it as part of
// `pnpm test` (test/design/guardrails.test.ts).
import tsParser from "@typescript-eslint/parser";
import strand from "./tools/guardrails/eslint-plugin.js";
import { allowlist } from "./tools/guardrails/allowlist.js";

const ui = "src/client/components/ui/**";

/**
 * The rules without the allowlist; tests use it to find stale entries.
 * @type {import("eslint").Linter.Config[]}
 */
export const guardrails = [
  {
    files: ["src/client/**/*.{ts,tsx}"],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { strand },
    rules: {
      "strand/no-raw-elements": "error",
      "strand/no-style-prop": "error",
      "strand/no-arbitrary-values": "error",
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "radix-ui", message: "Use a shadcn component (shadcn add …), not a Radix primitive." }],
          patterns: [{ group: ["radix-ui/*", "@radix-ui/*"], message: "Use a shadcn component, not a Radix primitive." }],
        },
      ],
    },
  },
  {
    // shadcn's own components: its code as shipped, built on Radix.
    files: [ui],
    rules: {
      "strand/no-raw-elements": "off",
      "strand/no-arbitrary-values": "off",
      "no-restricted-imports": "off",
    },
  },
];

export default [
  ...guardrails,
  ...allowlist.map((entry) => ({
    files: [entry.file],
    rules: Object.fromEntries(entry.rules.map((rule) => [rule, "off"])),
  })),
];
