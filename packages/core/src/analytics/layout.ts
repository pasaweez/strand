// The Analytics Engine data-point layout: which index, blob and double holds
// what. It is private to the analytics module. Every reader of the dataset
// (the fake today, the SQL queries later) must decode through this file, so a
// layout change breaks them in the same place.
import type { Click } from "./index.ts";

/** Bumped when the layout changes, so readers can tell old points from new. */
const LAYOUT_VERSION = "c1";

// Missing values are written as "", which is also how Analytics Engine returns
// a null blob, so the fake and the real dataset read back the same.
const orEmpty = (value: string | null) => value ?? "";
const orNull = (value: string) => (value === "" ? null : value);

export function encodeClick(click: Click): AnalyticsEngineDataPoint {
  return {
    // The index is the sampling key; Tracked clicks are counted per Workspace.
    indexes: [click.workspaceId],
    blobs: [
      LAYOUT_VERSION,
      click.linkId,
      click.source,
      orEmpty(click.country),
      orEmpty(click.city),
      click.device,
      click.os,
      click.browser,
      orEmpty(click.referrerHost),
    ],
    doubles: [click.at, click.bot ? 1 : 0],
  };
}

export function decodeClick(point: AnalyticsEngineDataPoint): Click {
  const blob = (i: number) => {
    const value = point.blobs?.[i];
    return typeof value === "string" ? value : "";
  };
  const workspaceId = point.indexes?.[0];
  const at = point.doubles?.[0];
  if (blob(0) !== LAYOUT_VERSION || typeof workspaceId !== "string" || at === undefined) {
    throw new Error(`Not a ${LAYOUT_VERSION} Click data point`);
  }
  return {
    linkId: blob(1),
    workspaceId,
    at,
    source: blob(2) as Click["source"],
    country: orNull(blob(3)),
    city: orNull(blob(4)),
    device: blob(5) as Click["device"],
    os: blob(6) as Click["os"],
    browser: blob(7) as Click["browser"],
    referrerHost: orNull(blob(8)),
    bot: point.doubles?.[1] === 1,
  };
}
