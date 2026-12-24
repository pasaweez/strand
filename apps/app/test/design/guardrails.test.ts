import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { ESLint } from "eslint";
import { afterAll, describe, expect, it } from "vitest";
import { guardrails } from "../../eslint.config.js";
import { allowlist } from "../../tools/guardrails/allowlist.js";

// The guardrails fail `pnpm test` when dashboard UI skips shadcn: ESLint for
// hand-made elements and styles, and a check that keeps one stylesheet with
// tokens only. Exceptions live in tools/guardrails/allowlist.js.

const app = path.join(import.meta.dirname, "../..");
const eslint = new ESLint({ cwd: app });

/** The rules that fire on `code` if it were the file at `file`. */
async function lint(code: string, file = "src/client/pages/scratch.tsx") {
  const [result] = await eslint.lintText(code, { filePath: path.join(app, file) });
  return result!.messages.map((message) => message.ruleId);
}

describe("the ESLint guardrails", () => {
  it("pass on the dashboard's source", async () => {
    const results = await eslint.lintFiles(["src/client"]);

    const errors = results.flatMap((result) =>
      result.messages.map((message) => `${path.relative(app, result.filePath)}:${message.line} ${message.ruleId}`),
    );
    expect(errors).toEqual([]);
  });

  it.each([
    ["button", `export const X = () => <button type="button">Go</button>;`],
    ["label", `export const X = () => <label htmlFor="q">Q</label>;`],
    ["input", `export const X = () => <input name="q" />;`],
    ["select", `export const X = () => <select name="q" />;`],
    ["textarea", `export const X = () => <textarea name="q" />;`],
    ["table", `export const X = () => <table />;`],
    ["dialog", `export const X = () => <dialog />;`],
  ])("fail on a raw <%s> outside the shadcn components", async (_, code) => {
    expect(await lint(code)).toEqual(["strand/no-raw-elements"]);
  });

  it("allow a hidden input, which isn't UI", async () => {
    expect(await lint(`export const X = () => <input type="hidden" name="next" value="/" />;`)).toEqual([]);
    expect(await lint(`export const X = () => <input type={"hidden"} name="next" value="/" />;`)).toEqual([]);
  });

  it("fail on a style prop", async () => {
    expect(await lint(`export const X = () => <div style={{ margin: 3 }} />;`)).toEqual(["strand/no-style-prop"]);
  });

  it.each([
    ["an arbitrary size", `p-[13px]`],
    ["an arbitrary color", `text-[#F25C2A]`],
    ["an arbitrary value behind a variant", `md:grid-cols-[1fr_2fr]`],
    ["a CSS variable shorthand", `bg-(--brand)`],
    ["an arbitrary property", `[mask-type:luminance]`],
    ["an arbitrary color with an opacity", `bg-[#F25C2A]/50`],
    ["an arbitrary opacity", `bg-brand/[0.3]`],
    ["an arbitrary line height", `text-sm/[17px]`],
  ])("fail on %s", async (_, className) => {
    expect(await lint(`export const X = () => <div className="flex ${className}" />;`)).toEqual([
      "strand/no-arbitrary-values",
    ]);
  });

  it("fail on an arbitrary value in a class string outside JSX", async () => {
    expect(await lint("export const x = `gap-2 w-[347px]`;")).toEqual(["strand/no-arbitrary-values"]);
  });

  it("fail on an arbitrary value built in a template", async () => {
    expect(await lint("export const x = (n: number) => `w-[${n}px]`;")).toEqual(["strand/no-arbitrary-values"]);
  });

  it("leave copy alone, even when it has brackets", async () => {
    expect(await lint(`export const x = "Link-(optional) [Turnstile site key] [beta]";`)).toEqual([]);
  });

  it("allow arbitrary variants, which shadcn blocks use", async () => {
    const className = `data-[state=open]:bg-card has-[>svg]:px-3 [&_svg]:size-4 *:data-[slot=x]:bg-card`;

    expect(await lint(`export const X = () => <div className="${className}" />;`)).toEqual([]);
  });

  it("fail on a Radix import outside the shadcn components", async () => {
    expect(await lint(`import { Slot } from "radix-ui";\nexport const s = Slot;`)).toEqual(["no-restricted-imports"]);
  });

  it("leave the shadcn components to shadcn, except for style props", async () => {
    const file = "src/client/components/ui/scratch.tsx";

    expect(await lint(`import { Slot } from "radix-ui";\nexport const X = () => <button className="p-[3px]" />;`, file)).toEqual([]);
    expect(await lint(`export const X = () => <div style={{ margin: 3 }} />;`, file)).toEqual(["strand/no-style-prop"]);
  });

  it("keep no stale allowlist entries: each one still breaks every rule it lists", async () => {
    const withoutAllowlist = new ESLint({ cwd: app, overrideConfigFile: true, overrideConfig: guardrails });
    const stale: string[] = [];
    for (const entry of allowlist) {
      const [result] = await withoutAllowlist.lintFiles([entry.file]);
      const fired = new Set(result!.messages.map((message) => message.ruleId));
      for (const rule of entry.rules) if (!fired.has(rule)) stale.push(`${entry.file} ${rule}`);
    }

    expect(stale).toEqual([]);
  });

  it("let an allowlisted file break only its listed rules", async () => {
    const code = `export const X = () => <span className="text-[22px]" />;`;

    expect(await lint(code, "src/client/logo.tsx")).toEqual([]);
    expect(await lint(code, "src/client/scratch.tsx")).toEqual(["strand/no-arbitrary-values"]);
    expect(await lint(`export const X = () => <div style={{}} />;`, "src/client/logo.tsx")).toEqual([
      "strand/no-style-prop",
    ]);
  });
});

const checker = path.join(app, "tools/guardrails/check-stylesheets.js");
const stylesheet = readFileSync(path.join(app, "src/client/index.css"), "utf8");
const scratch = mkdtempSync(path.join(tmpdir(), "strand-guardrails-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function runStylesheetCheck(target: string) {
  const run = spawnSync(process.execPath, [checker, target], { cwd: app, encoding: "utf8" });
  return { exitCode: run.status, output: run.stdout + run.stderr };
}

/** A copy of the dashboard's stylesheet in its own folder, plus extra files. */
function client(name: string, files: Record<string, string> = {}) {
  const dir = path.join(scratch, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "index.css"), stylesheet);
  for (const [file, content] of Object.entries(files)) writeFileSync(path.join(dir, file), content);
  return dir;
}

describe("the stylesheet check", () => {
  it("passes on the dashboard's one stylesheet", () => {
    expect(runStylesheetCheck("src/client")).toEqual({ exitCode: 0, output: "" });
  });

  it("fails when a second stylesheet is added", () => {
    const { exitCode, output } = runStylesheetCheck(client("two", { "page.css": ".a { color: red; }\n" }));

    expect(exitCode).toBe(1);
    expect(output).toContain("page.css");
  });

  it("fails when the stylesheet gains a class rule", () => {
    const dir = client("class");
    writeFileSync(path.join(dir, "index.css"), `${stylesheet}\n.foo {\n  color: red;\n}\n`);

    const { exitCode, output } = runStylesheetCheck(dir);

    expect(exitCode).toBe(1);
    expect(output).toContain(".foo");
  });

  it("fails when there is no stylesheet", () => {
    const dir = path.join(scratch, "none");
    mkdirSync(dir);

    expect(runStylesheetCheck(dir).exitCode).toBe(1);
  });

  it.each([
    ["a component layer", `@layer components {\n  .btn { color: red; }\n}`],
    ["a class in the base layer", `@layer base {\n  .btn { color: red; }\n}`],
    ["a rule nested in the tokens", `:root {\n  .btn { color: red; }\n}`],
    ["an import of another stylesheet", `@import "./extra.css";`],
  ])("fails on %s", (_, css) => {
    const dir = client(css.slice(0, 12).replace(/\W/g, "_"));
    writeFileSync(path.join(dir, "index.css"), `${stylesheet}\n${css}\n`);

    expect(runStylesheetCheck(dir).exitCode).toBe(1);
  });

  it("reads past braces and semicolons in strings", () => {
    const dir = client("strings");
    writeFileSync(path.join(dir, "index.css"), `${stylesheet}\n@layer base {\n  q::before { content: "};{"; }\n}\n`);

    expect(runStylesheetCheck(dir)).toEqual({ exitCode: 0, output: "" });
  });
});
