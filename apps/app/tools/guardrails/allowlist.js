// The one list of exceptions to the dashboard's guardrails. Each entry names a
// file under apps/app, the ESLint rules it may break and why. The stylesheet
// check has no exceptions. Keep it short:
// - permanent: a real reason that outlives the move to shadcn blocks;
// - temporary: a hand-made page or helper; remove the entry when that page
//   moves to blocks (ADR 0008).

/** @type {{ file: string, rules: string[], kind: "permanent" | "temporary", reason: string }[]} */
export const allowlist = [
  {
    file: "src/client/turnstile.tsx",
    rules: ["strand/no-arbitrary-values"],
    kind: "permanent",
    reason: "Reserves the Turnstile widget's fixed 65px height, so the form doesn't jump when it loads.",
  },
  {
    file: "src/client/logo.tsx",
    rules: ["strand/no-arbitrary-values"],
    kind: "permanent",
    reason: "The wordmark's size matches the landing page's logo.",
  },
  {
    file: "src/client/components/google-button.tsx",
    rules: ["strand/no-raw-elements", "strand/no-arbitrary-values"],
    kind: "permanent",
    reason: "Google's own dark sign-in button: its branding rules fix the colors and shape, so no shadcn Button.",
  },
  {
    file: "src/client/components/ui/sidebar.tsx",
    rules: ["strand/no-style-prop"],
    kind: "permanent",
    reason: "shadcn's sidebar sets its widths as CSS variables through `style`, and files in ui/ are never edited.",
  },
];
