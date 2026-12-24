#!/usr/bin/env node
// The dashboard keeps exactly one stylesheet, and it holds only Tailwind, the
// theme tokens and base styles (ADR 0008). Components style themselves with
// Tailwind classes. Usage: node tools/guardrails/check-stylesheets.js <dir>
// Exits 1 and prints each problem when the check fails. It has no exceptions.
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Top-level blocks allowed, and what may sit inside each. */
const BLOCKS = [
  { prelude: /^@theme\b/, nested: false },
  { prelude: /^:root$/, nested: false },
  // Base styles for elements (`body`, `h1`, `:focus-visible`), never classes.
  { prelude: /^@layer base$/, nested: true },
];
/** Top-level statements allowed. */
const STATEMENTS = [/^@import ("tailwindcss"|'tailwindcss')$/, /^@custom-variant\b/];

function stylesheets(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".css"))
    .map((entry) => path.join(entry.parentPath, entry.name));
}

/**
 * The stylesheet as a tree of rules: `{ prelude, line, rules }`. Statements
 * (ending in `;`) are rules with no `rules`; declarations inside blocks are
 * dropped. Comments and strings are skipped.
 */
function parse(css) {
  const root = { rules: [] };
  const stack = [root];
  let start = 0;
  let line = 1;
  let startLine = 1;
  const take = (end) => {
    const raw = css.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const lines = css.slice(start, start + lead).split("\n").length - 1;
    return { prelude: raw.trim().replace(/\s+/g, " "), line: startLine + lines };
  };
  for (let i = 0; i < css.length; i++) {
    const char = css[i];
    if (char === "\n") line++;
    if (char === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      const stop = end === -1 ? css.length : end + 2;
      line += css.slice(i, stop).split("\n").length - 1;
      // A comment before a rule is not part of its prelude.
      if (!css.slice(start, i).trim()) {
        start = stop;
        startLine = line;
      }
      i = stop - 1;
    } else if (char === '"' || char === "'") {
      const end = css.indexOf(char, i + 1);
      i = end === -1 ? css.length : end;
    } else if (char === "{") {
      const rule = { ...take(i), rules: [] };
      stack.at(-1).rules.push(rule);
      stack.push(rule);
      start = i + 1;
      startLine = line;
    } else if (char === "}" || char === ";") {
      const { prelude, line: at } = take(i);
      // Inside a rule, a `;` ends a declaration; only top-level statements count.
      if (char === ";" && stack.length === 1 && prelude) stack[0].rules.push({ prelude, line: at });
      if (char === "}" && stack.length > 1) stack.pop();
      start = i + 1;
      startLine = line;
    }
  }
  return root.rules;
}

/** Problems with the stylesheets under `dir`, as printable lines. */
function checkStylesheets(dir) {
  const files = stylesheets(dir);
  if (files.length !== 1) {
    const found = files.map((file) => path.relative(dir, file)).join(", ") || "none";
    return [`Expected exactly one stylesheet, found ${files.length} (${found}). Keep one, and style with Tailwind classes.`];
  }
  const [file] = files;
  const name = path.relative(dir, file);
  const problems = [];
  const report = (rule, why) => problems.push(`${name}:${rule.line} "${rule.prelude}": ${why}`);
  for (const rule of parse(readFileSync(file, "utf8"))) {
    if (!rule.rules) {
      if (!STATEMENTS.some((pattern) => pattern.test(rule.prelude))) {
        report(rule, 'only @import "tailwindcss" and @custom-variant statements belong here.');
      }
      continue;
    }
    const block = BLOCKS.find((allowed) => allowed.prelude.test(rule.prelude));
    if (!block) {
      report(rule, "only @theme, :root and @layer base blocks belong here.");
      continue;
    }
    for (const inner of rule.rules) {
      if (!block.nested) report(inner, `${rule.prelude} holds tokens only, no nested rules.`);
      else if (/[.#]/.test(inner.prelude.replace(/\([^)]*\)/g, ""))) {
        report(inner, "base styles select elements only: put classes on the component.");
      }
    }
  }
  return problems;
}

const self = fileURLToPath(import.meta.url);
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(self)) {
  const problems = checkStylesheets(path.resolve(process.argv[2] ?? "src/client"));
  for (const problem of problems) console.error(problem);
  process.exit(problems.length ? 1 : 0);
}
