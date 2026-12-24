# The dashboard is built from shadcn blocks, used as shipped

On 27 Sep 2026 we decided the dashboard (`apps/app/src/client`) is put together from official shadcn blocks and components, used as shipped. Only the theme tokens change. A review had found the hand-built pages full of spacing and alignment problems. Agents also kept writing their own components and CSS without checking shadcn first, so tools now enforce the mechanical rules below.

## Rules

- **Blocks first.** A page starts from the shadcn block closest to it, such as `login-03`, `sidebar-07` or `dashboard-01`. Anything the block doesn't cover is built from shadcn components. Search shadcn before building anything new with `shadcn search` / `shadcn view`. Run the repo's own `shadcn` from `apps/app`, so it uses that version and that `components.json`. If nothing fits, say so in the plan.
- **As shipped.** Keep a block's layout, spacing, sizes and states. Change only its content and wiring (text from the message catalog, data, handlers), and delete the parts Strand doesn't have, such as the email and password fields on a login block.
- **Change tokens, not classes.** When a page looks wrong, fix it in the theme tokens in `index.css`, not in a block's classes.
- **Never edit `components/ui`.** Files there come from `shadcn add`. When a page needs something different, wrap the component. Adding parts shadcn ships, such as `CardHeader`, is not an edit. The exceptions that already exist are ADR 0006's pills and radius, and ADR 0005's rule of no fixed text.
- **Composed components** live in `components/`, outside `ui/`. They are built from shadcn components only.
- **Uniqueness comes later.** It comes through tokens first (colors, fonts, radius), then after launch through a few signature pieces. It never comes from restyling blocks.

## What this changes in ADR 0006

On pages moved to blocks, the block's own layout wins over ADR 0006's page-level signature elements:

- the two-tone page titles;
- the orange-triangle mono labels;
- the rail layout;
- the sign-in page's two-column brand panel.

Block defaults are kept too. The sign-in page shows three:

- its muted page background (`bg-muted`) behind a darker card;
- its card title size;
- its in-text link style.

ADR 0006's theme stays in force: the colors, the 4px radius, pill buttons and inputs, no shadows, dark third-party widgets and the fonts. Pages that haven't moved yet keep ADR 0006's page-level elements until they do.

## Enforcement

`pnpm test` runs the guardrails in `apps/app/test/design/guardrails.test.ts`. They check the mechanical rules only. Blocks first, as shipped and never editing `components/ui` rest on this ADR and on review.

- **ESLint** (`apps/app/eslint.config.js`):
  - forbids the `style` prop everywhere;
  - outside `components/ui`, it forbids:
    - raw `button`, `label`, `input`, `select`, `textarea`, `table` and `dialog` elements (hidden inputs are fine);
    - arbitrary Tailwind values (arbitrary variants such as `data-[state=open]:` are fine);
    - Radix imports.
- **A stylesheet check** keeps one stylesheet, holding only the Tailwind import, custom variants, `@theme`, `:root` and element-only `@layer base`.
- **Exceptions** live in `apps/app/tools/guardrails/allowlist.js`, each with a reason:
  - permanent entries have a reason that outlives blocks, such as Google's branded sign-in button;
  - temporary entries are hand-made pages, removed as each page moves.

## Considered options

- **Ant Design Pro / ProComponents.** It is quick for tables and forms. It was rejected for the look, the theming fight, the bundle and the rewrite.
- **Keep hand-building pages to ADR 0006.** This is what produced the review's problems. It also needs design effort we don't want to spend before launch.
- **Paid block kits** (shadcnblocks, shadcn studio) and **Tremor** for analytics. These aren't ruled out. A ticket that needs one adds it as a registry in `components.json`.

## Consequences

- All pages have since moved to blocks, and the allowlist has no temporary entries left.
- The avoid-ai-design scanner may flag block defaults. Exempt a rule only when it fires, with the reason next to it.
- Dub.co (an open-source link shortener) is a useful reference for page structure. Look at it, but don't copy its code.
