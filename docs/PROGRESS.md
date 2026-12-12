# Build progress (Copilot updates this; one phase per chat)
Mark a phase DONE only when its "Done when" in docs/PHASE-MAP.md passes.

- [x] P0 Foundation
- [x] P1 Import & engine (includes reference test `npm run test:ref`, see PHASE-MAP)
- [x] P2 Read-only modules
- [x] P3 Manual resolution (incl. Dependents, auto-refresh, re-import)
- [x] P4 Export & settings (incl. Datasets page, PWA files)
- [x] P5 Hardening & release

## Notes
- P0: Added IndexedDB dataset isolation, responsive app shell/hash routes, and persisted Light/Dark/Auto themes.
- P0: `npm run build` emits the self-contained app plus PWA manifest and service worker; GitHub Pages workflow added.
- P0: Browser smoke test passed dataset creation/switching and reload persistence from `file://`.
- P0: Local data guard and git commit were skipped because this workspace has no Git repository.
- P1: Added text-safe SheetJS import, first-sheet previews, detected/manual column mapping, and atomic IndexedDB replacement.
- P1: Added normalization, T0–T9 matching, duplicates/conflicts, facility classification, validation, reconciliation, and cancellable Web Worker processing.
- P1: `npm test`, `npm run guard:data`, and `npm run build` pass; synthetic browser upload persisted 1:1 matched data without page errors.
- P1: `npm run test:ref` is available with privacy-safe aggregate assertions; the owner must run it locally against the real files.
- P2: Added Summary, Matched, both Not Found lists, Facility Breakdown, and Data Validation from the latest stored snapshot.
- P2: Added responsive virtualized tables, search/filter/sort/density/column controls, navigation counts, record details, and print styling.
- P2: Synthetic fixtures cover all read-only modules and a passing reconciliation; browser empty-state smoke test passed.
- P2: `npm test`, `npm run guard:data`, and `npm run build` pass.
- P3: Added verified manual matching/removal/rejection, reviewer metadata, conflict blocking, Undo toasts, bulk review, and match dialogs.
- P3: Added facility overrides/history with live impact preview, bulk changes, reset/Undo, Data Validation records, and auto/manual refresh modes with persisted pending changes.
- P3: Added Dependents with principal suggestions/search, NUP support, reviewer-gated add/edit/remove flows, live reconciliation, and re-import carry-over.
- P3: Re-import keeps stable-key decisions where resolvable and reports decisions not carried over as validation issues.
- P3: `npm test`, `npm run guard:data`, and `npm run build` pass; synthetic browser smoke test passed the new routes and refresh controls without page errors.
- P4: Added seven-sheet ExcelJS and per-module BOM CSV exports, snapshot validity guards, live formulas, text identifiers, highlights, and manual review metadata.
- P4: Added backup restore, dataset edit/duplicate/archive/compare/delete, per-dataset rules/settings, storage details, and guarded global data deletion.
- P4: Added service-worker versioning with an update prompt and wired thresholds, no-badge ranks, relationships, and facility rules into processing and resolution.
- P4: 27 unit tests, workbook round-trip, `npm run guard:data`, and `npm run build` pass; browser smoke passed settings/exports and synthetic backup restore.
- P5: Added AA contrast checks, labeled dialogs/tables, route focus, keyboard-safe mobile navigation, and import completion preservation.
- P5: Added synthetic Playwright import/mobile/offline/no-outbound-request coverage to CI; service-worker caches now use content-derived build IDs and block updates during active work.
- P5: Added deployment/privacy/recovery README guidance; 29 unit tests, production build, and Playwright E2E pass.
- P5: EnvKit local site root must be `yakap-enrollment-monitor\dist`; the hostname was corrected and serves HTML/PWA assets from `/`.
- P1 performance fix: Indexed exact/fuzzy candidate lookups avoid repeated full-list scans; worker progress advances during matching.
- P1 performance validation: 10,206 Alpha + 14,103 YAKAP synthetic records matched in ~3.9s; 30 unit tests and Playwright E2E pass.
- 2026-12-11 privacy-safe verification: guard:data, 30 unit tests, production build, and synthetic Playwright E2E pass; no local-data files were accessed.
- CI fix: Re-enabled Playwright Chromium installation before E2E; local full verification blocked by uncached dependencies.
- CI fix: Prevented mobile summary heading and report grid overflow; synthetic release E2E, unit tests, build, and data guard pass.
- Manual resolution fix: Passed the current report model to decision actions; synthetic manual-match E2E, unit tests, and build pass. Existing release E2E fails the mobile print-button viewport assertion.
- Dependents fix: Added a browser regression for the module-level Add dependent flow; it passes with 30 unit tests, build, and guard:data.
