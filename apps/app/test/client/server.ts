import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { sampleOwner } from "../worker/responses.ts";

// Answers at the fetch boundary with the Worker's response shapes. By default
// the visitor is signed in as the sample Workspace owner, who has no Links yet.
export const server = setupServer(
  http.get("*/api/me", () => HttpResponse.json(sampleOwner)),
  http.get("*/api/links", () => HttpResponse.json({ links: [], nextCursor: null })),
  http.post("*/auth/sign-out", () => new HttpResponse(null, { status: 204 })),
);

export const signedOut = http.get("*/api/me", () =>
  HttpResponse.json({ error: { code: "unauthorized", message: "Sign in to continue." } }, { status: 401 }),
);
