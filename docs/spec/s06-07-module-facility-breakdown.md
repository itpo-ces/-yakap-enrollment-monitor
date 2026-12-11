### 6.7 Module: Facility Breakdown
- Category totals (A, B, C) with number of facilities and a grand total that must equal Summary C + D (+ C-class disclosure).
- Table: Facility Name (as recorded), Classification, Confirmed Enrolled, Classification Basis. Sorted by class, then count descending; search and filter by class; horizontal bar chart (top 10) on larger screens.
- **Classification rules (case-insensitive, after normalization):**
  - **A – Enrolled at PRO (PNP Facilities):** name **starts with** `CAMP`; or contains `PNP`, `RMDU`, `REGIONAL MEDICAL AND DENTAL UNIT`, `NATIONAL POLICE`, or starts with `POLICE REGIONAL OFFICE`; "Camp Quintin M. Merecido Hospital" and "PNP General Hospital" are matched via these keywords (spelling variants like `ǪUINTIN` normalized).
  - **C – For Verification:** blank/too short/unidentifiable names; or a weak keyword hit (e.g. `CAMP` appearing mid-name such as "City Camp District Health Center"). Member = Yes with blank facility is also C. **Never auto-classified as B.**
  - **B – Other Institutions/Hospitals:** any other named facility.
- Rules are **editable in Settings** (keyword list with "starts with / contains / exact" types and a test box). Individual facilities can also be reclassified directly in this module (6.7.1).

#### 6.7.1 Change facility classification (manual override, in both directions)
Classification is never final: any facility can be moved between **A (PNP), B (Other), and C (For Verification)** at any time, e.g. a facility auto-classified B is later found to be PNP-operated (B → A), or one auto-classified A is found to be civilian (A → B), or either is parked in C pending verification.

- **Where:** a **"Change classification"** action on every row of the Facility Breakdown table (mobile: row tap → bottom sheet), plus **multi-select → "Change classification"** for several facilities at once. Also reachable from a Matched record's detail drawer and from Data Validation → "Facility for verification" items (action opens the same dialog for that record's facility).
- **Dialog fields:** facility name (as recorded) and number of confirmed enrolled personnel affected; current classification and its basis (rule/override); **new classification** (A / B / C radio); **reason/source** (required text, e.g. "Confirmed PNP-operated per memo dated …"); optional reference/attachment note; live **impact preview** ("C 2,692 → 2,699; D 5,597 → 5,590; E unchanged; F unchanged") before confirming.
- **Scope option:** "Apply to this exact facility name" (default) or "Apply to all name variants of this facility" (uses the variant/alias grouping in 6.8).
- **Effect:** the change is **saved immediately and, with auto-refresh ON (the default), applied to the report right away** (6.7.2); in manual mode it is staged as Pending until the user presses **Refresh data**. On refresh, Summary (C, D, E, F, G, H and disclosures), Facility Breakdown totals, Matched PNP Personnel (Facility Classification column), Data Validation and exports all recompute. Moving a facility out of C removes it from the "For Verification" disclosure; moving it into C adds it there. (In auto mode no Pending state appears.)
- **Overrides take precedence** over keyword rules and are applied to every record at that facility, including future imports of the same facility name.
- **Visibility:** an "Overridden" chip with tooltip (who/when/reason, original auto-classification) on the facility row and on affected personnel records; filter "Overridden only".
- **Revert:** "Reset to automatic" restores the rule-based classification; every change (including revert) is written to the **audit log** with timestamp, previous and new class, reason, and number of records affected, and shown as a **history list** per facility. Toast with **Undo** after each change.
- **Safeguards:** confirmation required; bulk changes show the list of facilities and total personnel affected; changing the class of a facility never changes enrollment status itself (Member = Yes/No is untouched), only whether it counts in C, D, or the For Verification disclosure.
- **Rules vs. overrides:** if a keyword rule is edited in Settings, overrides remain; Settings shows a notice of how many facilities currently have overrides.
- **Discard:** a pending (not yet refreshed) change can be discarded individually or all at once, restoring the previous class.

#### 6.7.2 Auto-refresh and the Refresh button
**Decided behavior: the report refreshes automatically (default ON).** Every change that affects the report — facility reclassification, keyword-rule edits, manual "Add to Matched", reject/remove match, imports — recalculates the Matched list, both Not Found lists, Summary, Facility Breakdown, Data Validation counts and reconciliation checks right away (debounced ~300 ms, computed in a Web Worker, incremental where possible). The user never has to remember to refresh for a valid report.

- **Status indicator** (top bar and Summary header): *"Updating…"* (with spinner) → **"Valid · refreshed 17:07"** (green ✓ + text). If reconciliation fails: **"Check failed"** (red) with the failing check.
- **Refresh data button** remains available at all times (top bar; Summary and Facility Breakdown headers) for a **full re-validation** (re-runs normalization-independent checks, facility classification and reconciliation from stored data) and as the apply action when manual mode is used. Each refresh/auto-refresh stores a **snapshot** with a stamp ("Last refreshed: <date, time> · v12") and a toast summarizing the effect (e.g. "2 facilities reclassified, 41 personnel moved B → A; Enrollment unchanged: 8,289") with **Undo** (restores the previous snapshot and the changed state).
- **Optional manual mode** (Settings → "Refresh report automatically after each change", **default ON**; turning it OFF enables the staged behavior below), for users who want to batch many changes and review the impact before applying.

**Manual mode behavior (only when auto-refresh is turned off):** changes are staged as pending.
- A pending facility row shows a **"Pending"** chip with old → new class (icon + text, not color alone).
- While anything is pending, the app is in an **"Report out of date"** state:
  - A sticky banner on every module: *"N changes pending. Figures do not yet include them. Refresh to update the report."* with **Refresh data** and **Review changes** buttons; the Summary and Facility Breakdown side-panel items show an amber dot.
  - Summary and Facility Breakdown keep the **last refreshed values**, stamped "Out of date".
  - **Export and Print are blocked** (or allowed only through "Export anyway", which stamps "OUT OF DATE – pending changes not applied" in the file).
- **Refresh data button:** always in the top bar (filled teal when changes are pending, neutral otherwise) and in the Summary and Facility Breakdown headers.
  1. Opens a review sheet listing pending changes with the projected effect on C, D, E, F, G, H (before → after).
  2. **Apply & refresh** re-runs, in a Web Worker with progress: facility classification → enrolled counts → Summary → Facility Breakdown → Data Validation issues → reconciliation checks (8.3).
  3. Saves a **snapshot** with a stamp ("Last refreshed: <date, time> · v12"), clears pending flags, and shows a toast ("2 facilities reclassified, 41 personnel moved B → A") with **Undo last refresh** (restores the previous snapshot and re-stages the changes).
  4. If reconciliation fails, a red banner names the failing check and export stays blocked.
- Pressing Refresh with nothing pending simply re-validates all figures and updates the stamp.
- In manual mode, manual match decisions (6.5/6.6), removals of matches, and keyword-rule edits also count as pending changes and are included in the same Refresh. (The Matched and Not Found lists still update immediately so the user sees their action; only the aggregated figures wait for Refresh.) In the default auto mode all of this happens immediately and the review sheet is skipped.
- Facility name variants (same facility, different punctuation/spelling) are listed in Data Validation; v1 counts them separately but offers an optional "merge variants" action (stored as an alias map).
