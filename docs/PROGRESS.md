# Build progress (Copilot updates this; one phase per chat)
Mark a phase DONE only when its "Done when" in docs/PHASE-MAP.md passes.

- [x] P0 Foundation
- [x] P1 Import & engine (includes reference test `npm run test:ref`, see PHASE-MAP)
- [ ] P2 Read-only modules
- [ ] P3 Manual resolution (incl. Dependents, auto-refresh, re-import)
- [ ] P4 Export & settings (incl. Datasets page, PWA files)
- [ ] P5 Hardening & release

## Notes
- P0: Added IndexedDB dataset isolation, responsive app shell/hash routes, and persisted Light/Dark/Auto themes.
- P0: `npm run build` emits the self-contained app plus PWA manifest and service worker; GitHub Pages workflow added.
- P0: Browser smoke test passed dataset creation/switching and reload persistence from `file://`.
- P0: Local data guard and git commit were skipped because this workspace has no Git repository.
- P1: Added text-safe SheetJS import, first-sheet previews, detected/manual column mapping, and atomic IndexedDB replacement.
- P1: Added normalization, T0–T9 matching, duplicates/conflicts, facility classification, validation, reconciliation, and cancellable Web Worker processing.
- P1: `npm test`, `npm run guard:data`, and `npm run build` pass; synthetic browser upload persisted 1:1 matched data without page errors.
- P1: `npm run test:ref` is available with privacy-safe aggregate assertions; the owner must run it locally against the real files.
