import type { Click, ClickWriter } from "./index.ts";
import { decodeClick } from "./layout.ts";

// Tests see Clicks, never the data-point layout.
export interface FakeClickWriter extends ClickWriter {
  /** The written points, decoded into Clicks. */
  clicks(): Click[];
  /** Every written point as one string, to check that a value appears nowhere. */
  rawText(): string;
}

/** Captures written data points. With `fail`, every write throws instead. */
export function fakeClickWriter(options: { fail?: boolean } = {}): FakeClickWriter {
  const points: AnalyticsEngineDataPoint[] = [];
  return {
    writeDataPoint(point) {
      if (options.fail) throw new Error("Analytics Engine write failed (fake)");
      if (point) points.push(structuredClone(point));
    },
    clicks: () => points.map(decodeClick),
    rawText: () => JSON.stringify(points),
  };
}
