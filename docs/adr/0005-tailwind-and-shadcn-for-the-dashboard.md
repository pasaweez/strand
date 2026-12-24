# The dashboard uses Tailwind v4 and shadcn/ui on Radix, themed with the Strand brand

> Superseded in part by `0006-dashboard-dark-only-matching-the-landing-page.md`: the dashboard is dark only, and its theme colors, radius and buttons come from the landing page. "Brand theme, not a preset" and "Light only" below no longer apply.

On 26 Sep 2026 we decided the dashboard (`apps/app/src/client`) moves from a hand-written stylesheet to Tailwind CSS v4 (`@tailwindcss/vite`) and shadcn/ui components on Radix primitives (`shadcn init --base radix`). The UI then had six pages, so moving everything at once was cheap, and it avoids two styling systems in the same app. The site (`apps/site`, Astro, static) is not covered; decide that with its own ticket.

## Rules

- **All at once.** Every existing page moves in one change, and `styles.css` is deleted. The move changes how pages are written, not what they show. Page structure, text and roles stay the same, so the existing client tests pass without edits. Features the design mockups show but the product doesn't have yet (tags, click counts, Domains in the sidebar) arrive with their own tickets.
- **Brand theme, not a preset.** shadcn's CSS variables hold the Strand brand, written in hex:
  - `background` cream `#F7F5F0`, `foreground` ink `#16181D`;
  - `card` and `popover` `#FFFEFB`;
  - `primary` ink with cream text;
  - `secondary` and `muted` sand `#EFEBE3`, `muted-foreground` `#5B5F68`;
  - `border` `#E4E0D6`, `input` `#CFC9BB`, `ring` orange `#F25C2A`;
  - `radius` 12px.

  A custom `brand` color, dark orange `#B8410F`, marks emphasis buttons such as "Create link". Orange is not put in `accent`, because shadcn uses `accent` for hover backgrounds and every ghost or outline button would turn orange. The bright orange `#F25C2A` fails WCAG AA contrast for text on cream, so it is used only for focus rings and decoration.
- **Light only.** No `.dark` theme at launch; the design has none. shadcn's variables allow one to be added later without touching components.
- **No fixed text in components.** Files in `components/ui` contain no fixed words, visible or screen-reader only. shadcn ships English strings such as the Dialog's `sr-only` "Close". Shared words come from `useI18n()`, and page-specific words come in as props. The UI is English only for now, with Thai deferred (ADR 0007), and the dashboard targets WCAG 2.1 AA.
- **Defaults kept:**
  - icons from `lucide-react`;
  - fonts still from Google Fonts, mapped to `font-sans` (IBM Plex Sans Thai), `font-display` (Bricolage Grotesque) and `font-mono` (JetBrains Mono);
  - the `@/` alias points to `src/client` only, not `src`, because `src/worker` shares the folder;
  - components live in `src/client/components/ui` and are added with `shadcn add` only when a page needs them, never `--all`.

## Guarding against generic "AI" design

Three tools were chosen. Only the scanner is in this repo; the two agent skills are not vendored here:

- **Impeccable** (`pbakaus/impeccable`). A ticket that changes UI runs its audit on the pages it touched, before code review.
- **avoid-ai-design's scanner** (`funboy322/avoid-ai-design`, `scripts/detect.mjs`). It runs as a check in CI to catch shadcn defaults left in place (`rounded-2xl shadow-lg`, untouched palettes and the like).
- **The official shadcn skill** (`shadcn-ui/ui`, `skills/shadcn`). It keeps CLI and registry use correct.

That scanner lists "cream + terracotta" as a second-order AI tell, and Strand's brand is cream and orange. We keep the brand: the landing page already uses it. The difference has to come from layout, type, spacing and component detail instead. The scanner's palette rule is switched off with a written reason. If an audit ranks the palette itself as a P0 (noticed by laypeople), the brand gets its own decision.

## Considered options

- **Base UI or React Aria instead of Radix.** React Aria has the strongest accessibility and i18n story, and Base UI is actively developed. Radix has the most shadcn examples and known fixes, including jsdom workarounds, and covers the launch components (Button, Input, Label, Card, Alert, Dialog, Select, Tabs, Toast) at WCAG 2.1 AA. Components are copied into the repo, so switching later means rewriting them.
- **New pages only, old pages later.** Rejected: two systems (`.button` and `<Button>`) would drift apart, and tickets wouldn't know which to use.
- **Wait for the E2E harness before migrating.** Rejected: the next tickets all add UI, and they should start on the new components. The existing role- and label-based tests guard behaviour. The harness's axe run will check contrast and accessibility later.
