import { isbot } from "isbot";

// Report buckets, not a full user-agent parser. Values are stable keys that the
// dashboard translates. In-app browsers come first because they matter most in
// Thailand, and their user agents also contain Chrome or Safari.

export type Device = "mobile" | "tablet" | "desktop" | "other";
export type Os = "ios" | "android" | "windows" | "macos" | "chromeos" | "linux" | "other";
export type Browser =
  | "line"
  | "facebook"
  | "instagram"
  | "tiktok"
  | "samsung"
  | "edge"
  | "opera"
  | "firefox"
  | "chrome"
  | "safari"
  | "other";

export interface UserAgentInfo {
  device: Device;
  os: Os;
  browser: Browser;
  /** Known bots and link-preview fetchers. */
  bot: boolean;
}

const OS_RULES: [RegExp, Os][] = [
  [/iPhone|iPod|iPad/, "ios"],
  [/Android/, "android"],
  [/Windows/, "windows"],
  [/CrOS/, "chromeos"],
  [/Macintosh|Mac OS X/, "macos"],
  [/Linux/, "linux"],
];

const BROWSER_RULES: [RegExp, Browser][] = [
  [/\bLine\//, "line"],
  [/FBAN|FBAV|FB_IAB/, "facebook"],
  [/Instagram/, "instagram"],
  [/musical_ly|BytedanceWebview/, "tiktok"],
  [/SamsungBrowser/, "samsung"],
  [/Edg(e|A|iOS)?\//, "edge"],
  [/OPR\/|Opera/, "opera"],
  [/Firefox\/|FxiOS/, "firefox"],
  [/Chrome\/|CriOS/, "chrome"],
  [/Version\/.*Safari\//, "safari"],
];

function firstMatch<T extends string>(ua: string, rules: [RegExp, T][]): T | "other" {
  return rules.find(([pattern]) => pattern.test(ua))?.[1] ?? "other";
}

function detectDevice(ua: string, os: Os): Device {
  if (/iPad|Tablet/.test(ua) || (os === "android" && !/Mobile/.test(ua))) return "tablet";
  if (/Mobi|iPhone|iPod/.test(ua)) return "mobile";
  if (os === "windows" || os === "macos" || os === "chromeos" || os === "linux") return "desktop";
  return "other";
}

export function parseUserAgent(ua: string): UserAgentInfo {
  const os = firstMatch(ua, OS_RULES);
  return {
    device: detectDevice(ua, os),
    os,
    browser: firstMatch(ua, BROWSER_RULES),
    bot: isbot(ua),
  };
}
