# avoid-ai-design scanner (vendored)

- Source: https://github.com/funboy322/avoid-ai-design, `scripts/detect.mjs` and `LICENSE` (MIT).
- Commit: `2b7c71836b06cdf6b3d73265b56490c1b75ad5aa` (v0.4.0, 24 Sep 2026). Unchanged.
- sha256 of `detect.mjs`: `0b317eefbc27ad2c9ea35149734c14a1e421162d860b3dcec97072744a524fb5`.
- Read in full before adding: it imports only `node:fs` and `node:path`, reads files and prints a report. No network, no writes, no child processes.

Only the scanner is used, not the skill: the skill defaults to rewriting files, which we don't want. `test/design/scan.test.ts` runs it over `src/client` as part of `pnpm test`; `pnpm design:scan` runs it by hand. It exits 2 on any P0 or P1 finding.

Exemptions are comments in the source: `avoid-ai-design-ignore-file: <IDS>` for a file, `avoid-ai-design-ignore: <IDS>` on or just above a line. Each carries its reason. They are:

- `SD2` (near-black ground + vermilion accent), file-wide in `src/client/index.css`. Black with the `#F25C2A` orange is Strand's brand, from the landing page (ADR 0006).
- `C9` (muted text below AA), on the `--color-muted` line of `src/client/index.css`. The rule reads shadcn's `--muted`, a surface color, as text. Muted text is `--muted-foreground` `#9A9DA4`, 7.7:1 on black.

Only SD2 is a brand choice from ADR 0006. C9 is kept because the rule misreads a surface color as text. Any other finding is fixed, not ignored.

To update: copy `scripts/detect.mjs` from a newer commit after reading it, then update the commit and hash above.
