import { expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import headers from "../../public/_headers?raw";

// The dashboard's HTML and static files are served without the Worker, so
// they carry noindex themselves.

it("marks the dashboard page noindex", () => {
  const html = new DOMParser().parseFromString(indexHtml, "text/html");

  expect(html.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");
});

it("sends noindex with every static file", () => {
  expect(headers).toMatch(/^\/\*\n\s+X-Robots-Tag: noindex$/m);
});
