---
mode: agent
description: Build the next unfinished phase of the YAKAP Enrollment Monitor
---
Continue building the YAKAP Enrollment Monitor. Follow `.github/copilot-instructions.md`.

1. Read `docs/PROGRESS.md`. Find the FIRST phase not marked DONE. Work on that phase only.
2. Read `docs/PHASE-MAP.md`, then ONLY the spec files listed there for that phase (in `docs/spec/`). Never open `docs/specs.md` in full, and never open `local-data/` or any Excel/CSV file.
3. Do the phase's "Build" and "Done when" items from `docs/PHASE-MAP.md`. Write unit tests first for pure functions (matcher, normalizer, classifier, calculations). Use synthetic fixtures only.
4. Run `npm test` and fix until green. Run `npm run guard:data`. Run `npm run build` if the phase touches the app shell or bundle.
5. Commit with git: `P#: short summary` (skip if git is unavailable and tell me).
6. Update `docs/PROGRESS.md`: mark the phase DONE, add at most 5 lines of notes (decisions, anything left out, anything I must do by hand).
7. If the spec is ambiguous or conflicts with existing code, ask me ONE question and stop.
8. Stop after one phase. Reply in 5 lines or fewer: files changed, test result, and "start a new chat and run /build-app again".
