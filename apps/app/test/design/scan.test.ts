import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// The avoid-ai-design scanner fails `pnpm test` when a known AI-design tell
// reaches the dashboard's source. Exemptions live next to the choice they keep
// (tools/avoid-ai-design/SOURCE.md lists them).

const app = path.join(import.meta.dirname, "../..");
const scanner = path.join(app, "tools/avoid-ai-design/detect.mjs");

function scan(target: string) {
  const run = spawnSync(process.execPath, [scanner, "--json", target], { cwd: app, encoding: "utf8" });
  const report = JSON.parse(run.stdout) as { findings: { id: string; severity: string; file: string }[] };
  return { exitCode: run.status, findings: report.findings };
}

const scratch = mkdtempSync(path.join(tmpdir(), "strand-design-scan-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe("the design scanner", () => {
  it("passes on the dashboard's source", () => {
    const { exitCode, findings } = scan("src/client");

    expect(findings.filter((finding) => finding.severity !== "P2")).toEqual([]);
    expect(exitCode).toBe(0);
  });

  it("fails when a stock rounded-and-shadowed card is added", () => {
    const card = `<div className="rounded-2xl shadow-lg p-6">x</div>`;
    writeFileSync(path.join(scratch, "cards.tsx"), `export const Cards = () => (<>${card}${card}${card}</>);\n`);

    const { exitCode, findings } = scan(scratch);

    expect(findings.map((finding) => finding.id)).toContain("K2");
    expect(exitCode).toBe(2);
  });
});
