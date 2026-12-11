## 14. Decisions log and remaining questions

### 14.1 Decisions (confirmed by the owner)
| # | Topic | Decision |
|---|---|---|
| 1 | Hosting/delivery | **Standalone** single self-contained `index.html`, **developed in and hosted from a GitHub repository (GitHub Pages, HTTPS)** and installable as a PWA (manifest + service worker deployed beside it). A tagged-release copy of `index.html` is the offline / `file://` fallback (4.1). |
| 2 | Datasets | **Multiple datasets with a switcher** (units and/or monthly snapshots), fully isolated (6.11). |
| 3 | Other-region PNP facilities | **Yes**, RMDU / PNP hospitals / Camp facilities of other regions count as "Enrolled at PRO (PNP Facilities)" by default (keyword rules per 6.7; still editable per dataset and per facility). |
| 4 | Reviewer on manual actions | **Required** on every manual add (and recorded on reject/remove/facility/dependent changes) (6.5). |
| 5 | App lock | **Not included.** |
| 6 | UI technology | **HTML-only app, no React/Vue**; must look and feel like a modern app (Section 4, 9, 10). |
| 7 | Refresh | **Auto-refresh** is the default; a Refresh button remains for full re-validation; manual (staged) mode is an optional setting (6.7.2). |
| 8 | Matched / Not Found timing | **Auto-refresh**: manual decisions update the lists *and* the report figures immediately (6.5, 6.6, 6.7.2). |
| 9 | Reviewer names | **Free text** (required, 2–60 characters); **no pick-list** of authorized reviewers (6.5, 6.9). |
| 10 | Dataset period | **Date picker** (ISO "as of" date; month + year label derived) — no free text (6.11). |
| 11 | Identifiers | YAKAP is not expected to provide a unique ID, so matching stays **name-based**. In the Alpha List, **Badge Number is unique 1:1 except NUPs, who have none**; it is used for identity, search, validation and as the principal reference for dependents, not for matching. An ID tier T0 stays dormant unless a future YAKAP file carries a badge column (6.2). |
| 12 | Dependents | New **Dependents module** (6.12): the user links YAKAP registration records to a PNP personnel member as dependents; they are never counted as personnel; exported as a 7th sheet. |
| 13 | GitHub account | The app is uploaded to the **owner's personal GitHub account** (Pages at `<username>.github.io/<repo>/`); the origin-sharing rule in 4.1 applies. |
| 14 | Dependent relationships | **Default list** (Spouse, Child, Parent, Sibling, Other + text; editable in Settings). |
| 15 | Dependents in the export | **Default:** always included as the 7th sheet, plus the count in the Summary disclosures; they never change A–H. |

### 14.2 Remaining questions
None open. All owner questions are answered in 14.1 (v0.4); further questions will be added here during the build.
