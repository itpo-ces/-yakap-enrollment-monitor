## 12. Acceptance criteria and test plan

### 12.1 Reference dataset (regression baseline)
Using the two PRO 11 sample files (**run locally; the real files are never committed to the repository**, and CI runs the same tests on a synthetic fixture of identical structure), the app must reproduce the validated Excel output exactly, with no dependents added:

| Metric | Expected |
|---|---|
| Alpha List rows | 10,206 (no discrepancy vs prescribed 10,206) |
| YAKAP Registration rows | 14,103 |
| Confirmed matched personnel | 9,151 |
| Duplicate registrations (not counted) | 4 |
| Conflicting enrollment records | 4 |
| Not Found in PNP Alpha List (incl. uncertain) | 4,948 — of which flagged possible matches: 233 |
| Not Found in YAKAP Registration | 1,055 |
| Matched with YAKAP Member = No | 862 |
| **C** Enrolled at PRO (PNP facilities) | 2,692 |
| **D** Enrolled at Other Institutions/Hospitals | 5,597 |
| **E** Total enrolled | 8,289 |
| **F** Percentage | 81.22% |
| **G** Variance | 1,917 |
| **H** Percentage of variance | 18.78% |
| Enrolled with unclassified facility (Class C) | 0 |
| Enrolled with FPE = Yes | 3,337 |
| Facility Breakdown total | 8,289 |

### 12.2 Behavioral acceptance tests
1. Uploading both files and pressing Process produces the above numbers; reconciliation shows ✓.
2. Only exact/normalized name matches are counted; none of the 233 uncertain records affect C/D/E until added.
3. "Add to Matched" from Not Found in PNP Alpha List: record appears in Matched (badge "Manual"), disappears from both Not Found lists, Summary increases by 1 if Member = Yes, Undo restores all.
4. The same from Not Found in YAKAP Registration yields an identical final state.
5. Reject possible match → highlight removed; survives reload and re-import with "keep decisions".
6. Attempting to add a pair where the Alpha record is already matched shows a conflict and blocks a double count.
7. **Facility reclassification (both directions, auto-refresh ON by default):** changing a facility from B to A (and A to B, and to/from C) shows "Updating…" then "Valid · refreshed <time>" within ~1 s, and C, D, E, F, G, H and the Facility Breakdown reflect it without pressing anything. Example: moving a facility with N enrolled from B to A raises C by N and lowers D by N; E, F, G, H are unchanged. A toast offers Undo; the pressed **Refresh data** button performs a full re-validation with identical results.
7-manual. **Manual mode (auto-refresh OFF):** the same change saves as Pending; the app shows "Report out of date", Summary figures stay unchanged and stamped "Out of date", Export is blocked; **Refresh data** shows the before → after preview, applies it and returns the status to "Valid".
7a. Moving an enrolled-facility from A/B to C lowers E by that facility's count and raises the "unclassified" disclosure by the same amount.
7b. **Reset to rule default** and **Discard** of a pending change restore the prior state; **Undo last refresh** restores the previous snapshot and re-stages the changes.
7c. (Manual mode) Reload/close the browser with pending changes: they are still pending, and the report is still "Out of date". (Auto mode) Reload immediately after a change: the change and the refreshed figures are both persisted.
7d. Bulk change of several facilities and "Apply to similar names" show an accurate preview and produce the same totals as changing them one by one.
7e. Every reclassification appears in the audit log and Data Validation with its note.
7f. With auto-refresh on (default), no "out of date" state appears for any change.
7g. **Reviewer name:** "Add to Matched" cannot be confirmed without a reviewer name; the name appears in the Matched "Reviewed by" column, the audit log and the exported workbook.
7h. **Datasets:** creating a second dataset and switching shows fully separate data, decisions and facility overrides; Duplicate copies decisions; deleting one does not affect the other; Compare shows correct deltas; the last-used dataset reopens on launch.
7i. **Single file:** `index.html` opens by double-click, loads with no network access (verified with the network blocked), parses both reference files and shows the reference numbers.
7j. **GitHub Pages deployment:** the deployed HTTPS address loads from the repo sub-path, offers install, works offline after the first load, and shows "Update available" after a new deploy without losing data. Only same-origin static assets are requested; no request carries data. CI confirms no data file is in the repository or the deployed artifact.
7k. **Reviewer name (free text):** an empty or 1-character name blocks confirmation; 2–60 characters are accepted; Settings has no pick-list.
7l. **Period (date picker):** a dataset period can only be set with the date picker; the label shows month + year; datasets sort chronologically; a same-unit, same-month duplicate shows a warning.
7m. **Badge rules:** a duplicate Badge Number in Alpha raises a High issue; a blank badge on a NUP raises nothing (Info count only); a blank badge on a non-NUP raises a Medium issue (1 such record in the sample); exact badge search finds the person; NUPs are found by name.
7n. **Dependents:** (a) "Add as Dependent" from Not Found in PNP Alpha List with a principal chosen by badge number and a relationship moves the record to Dependents, reduces Not Found in PNP Alpha List by 1, leaves C–H unchanged, keeps reconciliation ✓ (with the dependents term), and Undo restores it; (b) a Matched record cannot be added as a dependent; (c) "Remove dependent" returns it to Not Found; (d) a NUP can be a principal; (e) links survive reload and re-import with "keep decisions"; (f) the export contains the Dependents sheet.
8. Badge Numbers and Member PINs are text in the UI and exports (verify a PIN starting with `0` and an 11-digit PIN round-trip unchanged).
9. Data persists after closing and reopening the browser; "Delete all data" removes everything (verified in IndexedDB).
10. Theme: Light/Dark/Auto work, persist, and show no flash on load; AA contrast verified for tokens.
11. Mobile (360 × 800): all modules usable, no horizontal page scroll, drawer + bottom nav work, comparison dialog usable one-handed.
12. Exported `.xlsx` opens in Excel with seven sheets (the six report sheets plus Dependents), live formulas that recalc to the same Summary values, text-formatted identifiers.
13. No network requests carry personnel data (verified in the browser network panel/e2e test).

---
