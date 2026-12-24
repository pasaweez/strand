import { encodeClick } from "./layout.ts";
import { parseUserAgent, type Browser, type Device, type Os } from "./user-agent.ts";

export type { Browser, Device, Os } from "./user-agent.ts";

/** The writer side of the Analytics Engine port. The real adapter is the dataset binding. */
export type ClickWriter = Pick<AnalyticsEngineDataset, "writeDataPoint">;

/** `qr` for a Scan (the Link was opened with `?s=qr`), `link` for any other Click. */
export type ClickSource = "qr" | "link";

/** One recorded Click. It never holds the visitor's IP address. */
export interface Click {
  linkId: string;
  workspaceId: string;
  /** When the redirect was served, in Unix epoch milliseconds. */
  at: number;
  source: ClickSource;
  country: string | null;
  city: string | null;
  device: Device;
  os: Os;
  browser: Browser;
  referrerHost: string | null;
  bot: boolean;
}

/** A request the redirect answered with a 302 to an active Link's destination. */
export interface RedirectedRequest {
  request: Request;
  link: { id: string; workspaceId: string };
  at: number;
}

/**
 * Records one Click. Pass the returned promise to `ctx.waitUntil`: it does its
 * work after the redirect response has gone out, and it never rejects, so a
 * failed write can't change the response.
 */
export async function recordClick(
  writer: ClickWriter,
  redirected: RedirectedRequest,
): Promise<void> {
  // Yield a full task so the response is sent before any parsing or writing.
  await new Promise((resolve) => setTimeout(resolve, 0));
  try {
    writer.writeDataPoint(encodeClick(toClick(redirected)));
  } catch (error) {
    // Only the error's message: the request and its IP headers are never logged.
    console.error("Click not recorded:", error instanceof Error ? error.message : "unknown error");
  }
}

function toClick({ request, link, at }: RedirectedRequest): Click {
  const cf = request.cf as IncomingRequestCfProperties | undefined;
  const { device, os, browser, bot } = parseUserAgent(request.headers.get("User-Agent") ?? "");
  return {
    linkId: link.id,
    workspaceId: link.workspaceId,
    at,
    source: new URL(request.url).searchParams.get("s") === "qr" ? "qr" : "link",
    country: cf?.country || null,
    city: cf?.city || null,
    device,
    os,
    browser,
    referrerHost: referrerHost(request.headers.get("Referer")),
    bot,
  };
}

function referrerHost(referer: string | null): string | null {
  if (!referer) return null;
  try {
    return new URL(referer).hostname || null;
  } catch {
    return null;
  }
}
