# Phase → spec files (attach only these per phase)
Section file names: `docs/spec/sNN-*.md` (see INDEX.md). Always add `s03` (principles) for matcher/report work.

| Phase | Build | Attach |
|---|---|---|
| P0 Foundation | repo, bundler → single index.html, tokens/theme, shell, router, IndexedDB + datasets | s04, s05, s07, s09, s10, s11, s06-11 |
| P1 Import & engine | parser, column mapping, normalizer, matcher T1–T9, classifier, validation + unit tests | s03, s06-01, s06-02, s06-07 (rules only), s06-08, s07, s08, s12 (12.1) |
| P2 Read-only modules | Summary, Matched, both Not Found lists, Facilities, Validation | s03, s06-03 … s06-08, s08, s09 |
| P3 Manual resolution | compare dialog, add/reject/remove/undo, reviewer, auto-refresh, Dependents, re-import | s06-04 … s06-07, s06-12, s07, s08 |
| P4 Export & settings | xlsx/csv, backup, rules editor, Datasets page, PWA files | s06-09, s06-10, s06-11, s04 |
| P5 Hardening | a11y, perf, e2e, CSP, Pages deploy | s10, s12, s04 (4.1) |
