# The dashboard is dark only and borrows the landing page's design language

> Superseded in part by `0008-dashboard-built-from-shadcn-blocks.md`: on pages moved to shadcn blocks, the block's layout wins over the page-level signature elements below. The theme still holds.

On 26 Sep 2026, later the same day as ADR 0005, we decided the dashboard (`apps/app/src/client`) looks like the marketing landing page (`apps/site`), not like the earlier light mockups. A visitor who clicks from the landing page into the app should feel they are still in the same product. The landing page is dark editorial: black, orange accent, hairlines, pills, mono labels. This supersedes two parts of ADR 0005: "Brand theme, not a preset" (the colors) and "Light only". Everything else in 0005 still holds (Tailwind v4, shadcn on Radix, all at once, no fixed text in components, the design skills).

## Rules

- **Dark only.** There is no light theme. shadcn's variables allow one later without touching components.
- **Theme, taken from the landing page's tokens:**
  - `background` `#000000`;
  - `card` and `popover` `#0D0E10`, set apart by a `#28292D` border, not a shadow;
  - the sidebar, `secondary` and `muted` `#151618`;
  - `border` `#28292D`, `input` `#3A3C41`;
  - `foreground` `#FFFFFF`, `muted-foreground` `#9A9DA4`;
  - `ring` `#FF7A45`;
  - `destructive` a bright red-orange that passes WCAG AA as text on black (pick the value in the spec);
  - `radius` 4px.
- **Buttons.** The primary button is a white pill with ink text (`.pill-white`). The emphasis button (such as "Create link") is an orange `#F25C2A` pill with ink `#0C0C0D` text (`.pill-orange`, about 5.9:1). This replaces 0005's dark-orange `#B8410F` button and its rule that `#F25C2A` is never a fill: that rule assumed cream text on orange. Focus rings keep an offset so they don't merge with the orange fill.
- **Shapes.** Buttons, single-line inputs and toggles are pills (`rounded-full`). Cards, panels, dialogs and textareas are 4px. Tags and badges are square.
- **No shadows.** Surfaces are separated by hairlines.
- **Signature elements from the landing page:**
  - mono uppercase labels with the orange triangle (`.label`) over sections, form groups and column heads (Thai text falls back to IBM Plex Sans Thai);
  - two-tone page titles: the `<h1>` keeps its exact current text, and a muted second half follows as a separate element, so accessible names and existing tests don't change. The muted `#6C7078` (about 4.2:1) is only for text 24px or larger; smaller muted text uses `#9A9DA4`;
  - the dark highlight (`.hl`, `#2B150C` on `#FFD8C6`), at most once per page;
  - the rail layout (label column, content column) on Create Link and Profile, one column on phones;
  - large mono numerals, saved for the analytics page.
- **Shell.** The sidebar stays, on `#151618` with a hairline, mono labels over nav groups and an orange dot on the current page (like `.tabs-v`).
  - On a phone it shrinks to a short bar above the page, decided after a visual review on 26 Sep 2026. The logo and navigation share one row, and the Workspace and Plan share the next. The mono labels and the Plan limits are kept for screen readers only.
  - The bar still stacks above the page, as before. It is not the rejected top bar: that one replaced the sidebar on every screen. When the navigation outgrows one row, the phone bar needs a menu.
- **Third-party widgets** use their dark variants (Turnstile `theme: "dark"`, Google's dark sign-in button). QR codes always sit on a white tile, because scanners need a light quiet zone.
- **The early mockups** are light and are not in this repo. Colors, radii and signature elements come from this ADR and the landing page's tokens.

## Considered options

- **Light, taking the landing page's cream section as the palette** (`#F4EEE6`, cards `#EBE0D3`). This was the first choice in the same session. It was reversed because a light app next to a black landing page still reads as two products.
- **Light cream with white cards, as 0005 had** (`#F7F5F0`, `#FFFEFB`). It looks like stock shadcn and doesn't match the landing page.
- **A top bar like the landing page instead of the sidebar.** It changes the page structure, which 0005 keeps fixed. It also needs a hamburger menu on phones once Domains, Analytics and Plans join the nav.

## Consequences

- The avoid-ai-design scanner's "cream + terracotta" palette exemption in 0005 may no longer be needed. Exempt a rule only if it actually fires, with the reason next to it.
