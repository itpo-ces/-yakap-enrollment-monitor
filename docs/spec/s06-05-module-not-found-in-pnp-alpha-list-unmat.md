### 6.5 Module: Not Found in PNP Alpha List (unmatched registrations)
Lists all YAKAP records that have no confirmed Alpha match, with **all 14 original YAKAP columns retained** plus: Verification Status, Possible Alpha List Match, Possible Match Badge No., Basis for Flag, YAKAP Row.

- Rows with a possible match are **highlighted yellow** (amber token in dark mode) with a "Possible match" chip showing score and reason.
- **Primary action — "Add to Matched PNP Personnel"** (for highlighted rows):
  1. Opens a **comparison dialog** (mobile: full-screen sheet): YAKAP record vs candidate Alpha record(s) with differing fields highlighted, reason and similarity score.
  2. If multiple candidates, the user selects one (radio).
  3. User confirms with a required checkbox ("I verified this is the same person"), a **required Reviewer name** field (**free text**, 2–60 characters, no pick-list of authorized reviewers; prefilled with the last reviewer name used on this device, editable; stored in settings as a convenience) and an optional note. The Add button stays disabled until both are provided.
  4. On confirm: record moves to Matched (Match Basis = "Manual – verified", with **reviewer name**, user note, timestamp — all shown in the record's detail drawer, in a "Reviewed by" column that can be toggled in Matched, in the audit log, and in the exported workbook), is removed from this list, and the candidate Alpha record is removed from "Not Found in YAKAP Registration". If the Alpha record is already matched to another registration, show a conflict warning and offer to record this one as a duplicate instead.
  5. A toast with **Undo** appears.
- The reviewer name is also required (same field) for **Bulk add**, **Reject possible match**, **Remove from matched**, facility **Change classification**, and every **Dependents** action (add, edit, change principal, remove), and is recorded in the audit log for each.
- **Second action — "Add as Dependent"** (available on every row, highlighted or not): opens the Dependents link dialog (6.12) for this YAKAP record; on confirmation it leaves this list.
- **Other actions:** "Reject possible match" (keep as Not Found; remove highlight; remember the rejection so it is not re-suggested), "Choose different Alpha record" (search Alpha list by name/badge and pick manually), bulk select → **Bulk add** / **Bulk reject** (bulk add shows a summary and requires confirmation; limited to rows with a single candidate).
- Filters: All / Possible matches / No candidate / Rejected; by province/municipality; Member Yes/No; search.
- Non-highlighted rows (no candidate) have no add action by default; an advanced "Search Alpha List and link" action allows manual linking with the same comparison/confirmation flow.
- Records here are **never included in the enrollment count** unless added to Matched. Records added as dependents leave this list and are never counted as personnel (6.12).
