# English only, global first

On 27 Sep 2026 Strand dropped Thai from the product: the dashboard and the marketing site are in English only, and Strand is positioned global first rather than Thai-first. Product Hunt is the main launch stage, and a product that calls itself Thai-first while showing Thai copy nobody has polished reads as unfinished to that audience. Thai is deferred, not abandoned.

## Consequences

- The dashboard keeps its i18n structure (`Language`, `Messages`, `useI18n`, `LanguageProvider`) with `en` as the only language. The `th` dictionary, the language switch and the `lang` cookie go. Adding Thai back means adding one dictionary and the switch.
- The UI font stays IBM Plex Sans Thai. It covers Latin, and people still type Thai into their own data (tags, destinations), which must render well.
- Fictional Thai sample businesses (Khao Hom Shop, `go.khaohom.example`) stay in sample data.
- LINE stays as one sharing channel among others in copy, not the lead audience.
