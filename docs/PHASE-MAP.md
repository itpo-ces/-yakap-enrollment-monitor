# Phase → spec files, build items, done criteria
Spec section files live in `docs/spec/sNN-*.md` (see INDEX.md). Add `s03` (principles) for matcher/report work.

## P0 Foundation
- Attach: s04, s05, s07, s09, s10, s11, s06-11
- Build: repo structure (§11) merged into the existing files (never overwrite `.gitignore`, `package.json`, `scripts/`, `.github/`, `.vscode/`, `docs/`); `package.json` scripts `build` and `test` (Node `node:test`, no extra deps); bundle script that inlines CSS/JS/icons into `dist/index.html` and emits `manifest.webmanifest` + `sw.js` beside it; design tokens (light/dark/auto, no flash); app shell + hash router; IndexedDB wrapper with `datasetId` on every store; dataset switcher; GitHub Actions workflow (guard:data → test → build → deploy `dist/` to Pages, relative URLs only).
- Done when: `npm run build` makes `dist/index.html` that opens by double-click, creates/switches datasets, and remembers the theme.

## P1 Import & engine
- Attach: s03, s06-01, s06-02, s06-07 (classification rules only), s06-08, s07, s08, s12 (12.1)
- Build: vendored SheetJS in `/vendor`; parser + column mapping (all cells as text); normalizer; matcher tiers T0–T9 with duplicates/conflicts; facility classifier (rules + overrides); validation issues incl. badge rules (duplicate badge, blank badge on non-NUP); summary calculations + reconciliation; Process in a Web Worker with progress. Plus `tests/reference.test.js` and `npm run test:ref`: reads the two real files from `local-data/` at runtime by fixed file name, asserts ONLY the aggregate numbers in 12.1, skips if files are missing, and never prints names, badge numbers, PINs or row content.
- Done when: unit tests pass on synthetic fixtures; `npm run test:ref` exists (the owner runs it locally).

## P2 Read-only modules
- Attach: s03, s06-03 … s06-08, s08, s09
- Build: Summary (table, KPI cards, disclosures, status strip), Matched, Not Found in PNP Alpha List, Not Found in YAKAP Registration, Facility Breakdown, Data Validation; virtualized tables, card lists under 640 px, side-panel count badges; no data-changing actions.
- Done when: synthetic fixtures show all modules and the reconciliation check (8.3) shows ✓.

## P3 Manual resolution
- Attach: s03, s06-04 … s06-07, s06-12, s07, s08
- Build: comparison dialog; Add to Matched (reviewer name required), Reject, Remove, bulk, Undo toasts; facility reclassification with impact preview; auto-refresh pipeline + snapshots + audit log; Dependents module (6.12); re-import with kept decisions (7.5).
- Done when: acceptance tests 3–7n in s12 pass on synthetic fixtures.

## P4 Export & settings
- Attach: s06-09, s06-10, s06-11, s04
- Build: ExcelJS export (six sheets + Dependents, live formulas, text identifiers) and CSV; backup/restore JSON; Settings (rules editor, thresholds, reviewer default, no-badge ranks, relationships); Datasets page (duplicate, archive, compare, delete); finish manifest + service worker with update prompt.
- Done when: exported workbook opens with seven sheets and formulas recalc; backup round-trips.

## P5 Hardening & release
- Attach: s10, s12, s04 (4.1)
- Build: accessibility pass, phone performance, end-to-end tests (Playwright, synthetic data), CSP review (no network requests carry data), README for deployment.
- Done when: s12 behavioral tests pass; Pages deploy workflow succeeds.
