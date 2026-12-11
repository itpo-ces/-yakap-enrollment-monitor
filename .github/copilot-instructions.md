# YEM — always-on rules (keep this file short)

Project: YAKAP Enrollment Monitor. One self-contained `index.html`, vanilla JS + CSS, no React/Vue, no backend, IndexedDB, Web Workers. Hosted on GitHub Pages.

## Spec access (token budget)
- Never open `docs/specs.md` in full. Read `docs/spec/INDEX.md`, then ONLY the section files the task needs (`docs/spec/sNN-*.md`). Phase → files: `docs/PHASE-MAP.md`.
- If the spec and the code disagree, stop and ask; do not guess.

## Privacy (hard rules)
- Never read, open, print or commit anything in `local-data/` or any `.xlsx/.xls/.csv`. Real data never goes into prompts, tests, logs or fixtures.
- Fixtures are synthetic only. No network requests, no CDN, no analytics. Identifiers (badge, PIN) are always strings.

## Code style (cheap to read, cheap to change)
- Small ES modules, ≤ 250 lines each, pure functions for matcher/normalizer/classifier. JSDoc types, no TypeScript build step.
- No new dependencies unless the spec names them (SheetJS, ExcelJS, vendored in `/vendor`). Never open `/vendor` or `/dist`.
- Prefer editing existing files with minimal diffs. Do not rewrite whole files, reformat untouched code, or add speculative features.

## Reply style
- No explanations, summaries or restating the task. After work: list changed files + test result, max 5 lines.
- Run tests in the terminal; show me only failing lines.
- One phase per chat. If context is getting long, tell me to start a new chat.

## Resuming
- `docs/PROGRESS.md` is the only memory between chats. Read it first, update it last. One phase per chat.
