import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";
import { server } from "./server.ts";
import { passingTurnstile } from "./turnstile.ts";

// jsdom has no matchMedia; the sidebar asks it whether the screen is a phone's.
// No query matches, so tests see the wide layout (jsdom is 1024px wide).
window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

// Nor ResizeObserver, which a tooltip uses to place itself.
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));

beforeEach(() => {
  window.turnstile = passingTurnstile();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0]!.trim();
    if (name) document.cookie = `${name}=; Path=/; Max-Age=0`;
  }
});

afterAll(() => server.close());
