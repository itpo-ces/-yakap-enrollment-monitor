# Prompts for GitHub Copilot (VS Code, Agent mode)

## 1) Kickoff (paste once, in a NEW Agent chat)
You are building the "YAKAP Enrollment Monitor" described in the spec. Follow `.github/copilot-instructions.md` strictly.

Context: read `docs/spec/INDEX.md` and `docs/PHASE-MAP.md` only. Do NOT open `docs/specs.md` in full.

Task: Phase P0 only. Attach/read just the spec files listed for P0 (includes s11 for the structure).
Existing files (`.gitignore`, `package.json`, `scripts/`, `.github/`, `.vscode/`, `docs/`) must NOT be overwritten: merge into them, and add `build` and `test` scripts to `package.json`.
1. Create the repo structure from spec §11 (`/src`, `/build`, `/tests`, `/vendor`) and a Node bundle script (no framework) that inlines CSS/JS/icons into `dist/index.html` and emits `manifest.webmanifest` + `sw.js` beside it.
2. Implement design tokens (light/dark/auto, no flash), app shell, hash router, and the IndexedDB wrapper with `datasets` isolation (`datasetId` on every store).
3. Add the GitHub Actions workflow: `npm run guard:data` → tests → bundle → deploy `dist/` to GitHub Pages (relative URLs only).
4. Add a minimal unit-test setup (Node's built-in `node:test`, no extra deps).

Rules: no dependencies beyond what the spec names; no network requests; no data files; modules ≤ 250 lines.
Done when: `npm run build` produces `dist/index.html` that opens by double-click, switches datasets, and persists the theme. Then stop.
Reply format: changed files + test result, max 5 lines.

## 2) Per-phase template (new chat each time)
Implement phase **{P1}** only. Follow `.github/copilot-instructions.md`.
Read: `docs/PHASE-MAP.md`, then ONLY the spec files it lists for this phase.
Acceptance: the matching items in `docs/spec/s12-*.md` (§12.2). Write the unit tests first for pure functions; implement until green.
If anything in the spec is ambiguous or conflicts with existing code, ask me one question and stop.
Reply format: changed files + test result, max 5 lines.

## 3) Fix / small change template (cheapest)
In `{path/to/file.js}`, {one-sentence change}. Spec ref: `docs/spec/{file}.md`. Minimal diff, no refactor, no explanation. Run `{test cmd}` and show only failures.

## 4) Review before merging (use a stronger model, once per phase)
Review the diff of this phase against `docs/spec/{files}`. List only: spec violations, privacy risks (data in logs/network/URLs), and counting errors (a person counted twice, dependents counted as personnel). No style comments.

## 5) Reference-data test (run once after P1; Copilot never reads the real files)
Add `tests/reference.test.js` (node:test) and `npm run test:ref`. The test reads the two real files from `local-data/` at runtime by fixed file name, runs the real import + matching pipeline, and asserts ONLY the aggregate numbers in spec 12.1 (rows, confirmed matched, duplicates, conflicts, not found counts, C, D, E, F, G, H, FPE count). If the files are missing, the test skips with a clear message. It must never print names, badge numbers, PINs or any row content, only counts. Do not open or read anything in `local-data/` yourself. Reply: files changed, max 5 lines. (You run `npm run test:ref` locally and tell Copilot only which numbers differ.)

## 6) Phase P2 (new chat)
Implement phase **P2** only (read-only modules: Summary, Matched, Not Found in PNP Alpha List, Not Found in YAKAP Registration, Facility Breakdown, Data Validation). Follow `.github/copilot-instructions.md`.
Read: `docs/PHASE-MAP.md`, then ONLY the P2 spec files. Reuse the existing P1 engine; do not change matcher logic. Virtualized tables on desktop, card lists under 640 px, count badges in the side panel, report status strip ("Valid · refreshed hh:mm"), reconciliation block (8.3) showing ✓.
No manual actions yet (Add to Matched, Dependents actions, reclassification are P3).
Done when: loading synthetic fixtures shows all six modules and the reconciliation check passes. Then stop.
Reply format: changed files + test result, max 5 lines.
