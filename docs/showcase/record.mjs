// Makes the clip of the README again, from the real dashboard and Worker with a local D1 database.
// It puts a sample user and sample Links in that database, and a stored "safe" verdict for the one
// sample destination, so no Google sign-in and no Web Risk key is needed.
// Needs ffmpeg and playwright. First, in apps/app:
//   cp .dev.vars.example .dev.vars   (the Google and Web Risk values can stay empty)
//   pnpm exec wrangler d1 migrations apply strand --local
//   pnpm dev
// Then, from the root: node docs/showcase/record.mjs http://localhost:5173
import { execFileSync } from "node:child_process";
import { createHash, createHmac } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const APP = process.argv[2];
if (!APP) throw new Error("Give the address of the app, such as http://localhost:5173");
const HERE = import.meta.dirname;
const APP_DIR = join(HERE, "../../apps/app");
const SIZE = { width: 1040, height: 650 };
const DESTINATION = "https://example.com/menu";
const SLUG = "menu";

// ---- Sample data in the local database ----

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const link = (n, slug, path) =>
  `('sample-link-${n}','sample-workspace','short-domain.invalid','${slug}','https://example.com/${path}',${now - n * DAY},${now - n * DAY})`;
const sql = `
DELETE FROM links WHERE workspace_id = 'sample-workspace';
DELETE FROM audit_log WHERE actor = 'user:sample-user';
INSERT OR REPLACE INTO users (id, email, name, google_id, created_at) VALUES ('sample-user','ada@example.test','Ada (sample)','sample-google-id',${now - 9 * DAY});
INSERT OR REPLACE INTO workspaces (id, owner_user_id, name, created_at) VALUES ('sample-workspace','sample-user','Sample workspace',${now - 9 * DAY});
INSERT INTO links (id, workspace_id, host, slug, destination, created_at, updated_at) VALUES ${link(2, "booking", "book-a-table")}, ${link(5, "map", "how-to-find-us")};
INSERT OR REPLACE INTO url_checks (url_hash, verdict, checked_at) VALUES ('${createHash("sha256").update(DESTINATION).digest("hex")}','safe',${now});
`;
const work = mkdtempSync(join(tmpdir(), "readme-clip-"));
writeFileSync(join(work, "sample.sql"), sql);
execFileSync("pnpm", ["exec", "wrangler", "d1", "execute", "strand", "--local", "--file", join(work, "sample.sql")], {
  cwd: APP_DIR,
  stdio: "ignore",
});

// A session cookie signed with the local secret, in the format of src/worker/session.ts.
const secret = readFileSync(join(APP_DIR, ".dev.vars"), "utf8").match(/^SESSION_SECRET=(.*)$/m)[1].trim();
const value = `sample-user:sample-workspace:${now + DAY}`;
const signed = `${value}.${createHmac("sha256", secret).update(value).digest("base64")}`;

// ---- The clip ----

// The app waits for its server, so the frames are live screenshots, each with its own duration.
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 2, colorScheme: "light" });
  await context.addCookies([
    { name: "__Host-session", value: encodeURIComponent(signed), domain: new URL(APP).hostname, path: "/", secure: true, httpOnly: true, sameSite: "Lax" },
  ]);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);

  const frames = [];
  let at = { x: 620, y: 400 };
  const shot = async (ms) => {
    const file = join(work, `${String(frames.length).padStart(4, "0")}.png`);
    await page.screenshot({ path: file, caret: "initial" });
    frames.push({ file, ms });
  };
  const cursor = async () => {
    await page.evaluate((p) => {
      let arrow = document.getElementById("clip-cursor"); // a screenshot has no cursor
      if (!arrow) {
        arrow = document.createElement("div");
        arrow.id = "clip-cursor";
        arrow.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none";
        arrow.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M3 2v17l4.5-4 3 7 3.5-1.5-3-6.8h6z" fill="#fff" stroke="#000" stroke-width="1.5"/></svg>';
        document.body.append(arrow);
      }
      arrow.style.transform = `translate(${p.x}px,${p.y}px)`;
    }, at);
  };
  const click = async (locator) => {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    const from = at;
    const to = { x: box.x + Math.min(box.width / 2, 90), y: box.y + box.height / 2 };
    for (let i = 1; i <= 8; i++) {
      const t = (1 - Math.cos((Math.PI * i) / 8)) / 2;
      at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      await page.mouse.move(at.x, at.y);
      await cursor();
      await shot(60);
    }
    await shot(200);
    await locator.click();
  };
  const type = async (text) => {
    for (let i = 0; i < text.length; i += 3) {
      await page.keyboard.type(text.slice(i, i + 3));
      await shot(110);
    }
    await shot(300);
  };
  const rows = page.getByRole("row");

  await page.goto(APP);
  await rows.nth(2).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await cursor();
  await shot(700);

  await click(page.getByRole("link", { name: "Create link" }).last());
  await page.locator("#destination").waitFor();
  await cursor();
  await shot(700);
  await click(page.locator("#destination"));
  await type(DESTINATION);
  await click(page.locator("#slug"));
  await type(SLUG);
  await click(page.locator('button[type="submit"]'));
  await page.getByRole("status").filter({ hasText: SLUG }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await cursor();
  await shot(1700);

  await click(page.getByRole("status").getByRole("link"));
  await rows.nth(3).waitFor();
  await cursor();
  await shot(2000);

  const list = frames.map((f) => `file '${f.file}'\nduration ${f.ms / 1000}`).join("\n");
  writeFileSync(join(work, "frames.txt"), `${list}\n`);
  const gif = join(HERE, "create-link.gif");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(work, "frames.txt"), "-vf",
    "scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
    "-fps_mode", "passthrough", "-final_delay", String(frames.at(-1).ms / 10), gif], { stdio: "inherit" });
  console.log(gif, statSync(gif).size, "bytes,", frames.reduce((s, f) => s + f.ms, 0) / 1000, "s");
} finally {
  await browser.close();
  rmSync(work, { recursive: true });
}
