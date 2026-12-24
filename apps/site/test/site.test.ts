import { planLimits, planPrice, type Plan } from "@strand/core/plans";
import { JSDOM } from "jsdom";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { APP_ORIGIN } from "./build.ts";

const DIST = fileURLToPath(new URL("../dist", import.meta.url));
const APP = APP_ORIGIN;

function page(path: string): Document {
  const file = join(DIST, path === "/" ? "index.html" : `${path.replace(/^\/|\/$/g, "")}/index.html`);
  return new JSDOM(readFileSync(file, "utf8")).window.document;
}

function htmlFiles(dir = DIST): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith(".html") ? [path] : [];
  });
}

describe("the shorten box", () => {
  it("is a plain GET form to the app's Create Link page", () => {
    const form = page("/").querySelector<HTMLFormElement>("form#shorten");
    expect(form).not.toBeNull();
    expect(form!.getAttribute("method")).toBe("get");
    expect(form!.getAttribute("action")).toBe(`${APP}/new`);

    const inputs = form!.querySelectorAll("input");
    expect(inputs).toHaveLength(1);
    const input = inputs[0]!;
    expect(input.name).toBe("url");
    expect(input.type).toBe("text");
    expect(input.getAttribute("inputmode")).toBe("url");
    expect(input.required).toBe(true);
    expect(form!.querySelector(`label[for="${input.id}"]`)?.textContent?.trim()).toBeTruthy();
  });

  it("runs no script of its own", () => {
    const form = page("/").querySelector("form#shorten")!;
    expect(form.outerHTML).not.toMatch(/\son[a-z]+=/i);
  });
});

describe("pricing", () => {
  const PAID: Plan[] = ["starter", "pro", "agency"];

  for (const path of ["/", "/pricing/"]) {
    describe(path, () => {
      it("sends Free to sign-in and gives paid Plans no button until the Plans page exists", () => {
        const doc = page(path);
        expect(doc.querySelector('[data-plan="free"] a')?.getAttribute("href")).toBe(`${APP}/auth`);
        for (const plan of PAID) {
          expect(doc.querySelector(`[data-plan="${plan}"]`)).not.toBeNull();
          expect(doc.querySelector(`[data-plan="${plan}"] a`)).toBeNull();
        }
      });

      it("shows every paid Plan as planned", () => {
        const doc = page(path);
        for (const plan of PAID) {
          expect(doc.querySelector(`[data-plan="${plan}"]`)?.textContent).toContain("Planned");
        }
        expect(doc.body.textContent).not.toMatch(/waitlist|open at launch|open now|coming soon/i);
      });

      it("shows the prices and limits defined in core", () => {
        const doc = page(path);
        for (const plan of ["free", ...PAID] as Plan[]) {
          const card = doc.querySelector(`[data-plan="${plan}"]`)!;
          const price = planPrice(plan);
          const limits = planLimits(plan);
          const amount = card.querySelector(".price b")!;
          expect(amount.textContent).toBe(`$${price.monthly}`);
          if (plan !== "free") {
            expect(amount.getAttribute("data-m")).toBe(String(price.monthly));
            expect(amount.getAttribute("data-y")).toBe(String(price.yearly));
          }
          const items = [...card.querySelectorAll("li")].map((li) => li.textContent!.trim());
          expect(items).toContain(`${limits.trackedClicksPerMonth.toLocaleString("en")} tracked clicks a month`);
          expect(items).toContain(`${limits.customDomains} custom domain${limits.customDomains === 1 ? "" : "s"}`);
        }
      });
    });
  }
});

describe("every page", () => {
  const files = htmlFiles();

  it("includes the pages the site promises", () => {
    const pages = files.map((file) => relative(DIST, file)).sort();
    expect(pages).toEqual(
      ["404.html", "index.html", "pricing/index.html", "privacy/index.html", "terms/index.html"].sort(),
    );
  });

  it("never names the tech stack", () => {
    for (const file of files) {
      const html = readFileSync(file, "utf8");
      expect(html, relative(DIST, file)).not.toMatch(
        /cloudflare|\bworkers?\b|\bD1\b|analytics engine|drizzle|\bhono\b|\bastro\b|\bvite\b/i,
      );
    }
  });

  it("says plainly what is not ready", () => {
    for (const file of files) {
      const status = new JSDOM(readFileSync(file, "utf8")).window.document.querySelector("#status");
      expect(status?.textContent, relative(DIST, file)).toContain(
        "Custom domains, QR codes and analytics are not ready yet.",
      );
    }
  });

  it("is in English", () => {
    for (const file of files) {
      const doc = new JSDOM(readFileSync(file, "utf8")).window.document;
      expect(doc.documentElement.lang, relative(DIST, file)).toBe("en");
      expect(doc.title, relative(DIST, file)).toMatch(/Strand/);
    }
  });
});

describe("privacy and terms", () => {
  for (const path of ["/privacy/", "/terms/"]) {
    it(`${path} keeps its placeholders visible`, () => {
      const text = page(path).body.textContent!;
      expect(text).toContain("[contact email]");
      expect(text).toContain("[Operator legal name]");
    });
  }
});
