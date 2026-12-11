# YAKAP Enrollment Monitor — Product & Technical Specification

**Working name:** YAKAP Enrollment Monitor (YEM)
**Version:** 0.4 (draft for approval — v0.3 decisions plus: free-text reviewer name, date-picker dataset period, GitHub repository + GitHub Pages hosting (installable PWA), badge-number rules (NUPs have none), and the new **Dependents** module; see Sections 4.1, 6.12 and 14)
**Origin:** Productizes the manual PRO 11 YAKAP PhilHealth Enrollment Report workflow (Excel workbook, 6 worksheets).
**Confidentiality:** Handles personnel and PhilHealth data. The app is designed so that **no data ever leaves the user's browser**.

---

## 1. Purpose and scope

### 1.1 Goal
Let a PNP unit (initially PRO 11, reusable by any PRO/unit) upload two Excel files, have the app validate, match and classify the records, resolve uncertain records manually, and produce the YAKAP PhilHealth Enrollment Summary Report, all without a server.

### 1.2 Input files (the user uploads exactly these two)
| Short name | Official name in the brief | Role |
|---|---|---|
| **PNP Alpha List** | `PNP_PRO_11_Personnel_Alpha_List.xlsx` | Official reference of unit personnel (the "source of truth" for who belongs to the unit). |
| **YAKAP Registration List** | `YAKAP_PRO_11_PNP_Personnel_Registration_List.xlsx` | PhilHealth registration/enrollment records. |

> Note: in the request these were called the "YAKAP Alpha List" and "PNP Alpha List". This spec uses **YAKAP Registration List** and **PNP Alpha List** to match the original brief and the Excel report.

### 1.3 In scope (v1)
- Upload, parse, validate both files.
- Automated matching with confidence tiers; manual resolution of uncertain records.
- Facility classification (PNP / Other / For Verification), with editable rules.
- The six modules mirroring the Excel report sheets (Section 6), plus the **Dependents** module for YAKAP registrations that belong to PNP personnel's dependents (Section 6.12).
- Export of the full report to `.xlsx` (with live formulas) and per-module CSV.
- **Multiple datasets** (e.g. other units, monthly snapshots) with a dataset switcher; each dataset is fully isolated (Section 6.11).
- **Reviewer name recorded** on every manual decision (Section 6.5).
- Local-only persistence; dark / light / auto theme; mobile-first responsive UI; **standalone, single-HTML-file app**, developed in and **hosted from a GitHub repository (GitHub Pages)**, installable as a PWA (Section 4.1).

### 1.4 Out of scope (v1)
- User accounts, server, cloud sync, multi-user collaboration.
- Direct PhilHealth integration or API calls.
- Editing source personnel data (Alpha List values are read-only).
- A separate enrollment target or percentage for dependents (they are recorded and disclosed only, never counted as personnel).

---

## 2. Users and key scenarios

| Persona | Need |
|---|---|
| **Data analyst / PNP admin** (primary) | Upload lists, review flagged records, finalize and export the report. |
| **Unit commander / reviewer** (secondary, view-mostly, often on phone) | Open the Summary and Facility Breakdown quickly; see percentage and variance. |

Primary scenarios:
1. First-time import → see the summary within seconds.
2. Re-import an updated list (monthly) → keep previous manual decisions where the same records still exist.
3. Resolve flagged records → "Add to Matched" → numbers update instantly.
4. Export the report to Excel for submission.
5. Record YAKAP registrations that are PNP dependents against their principal (the personnel member), so they stop appearing as unresolved "Not Found" records.

---

## 3. Core principles
1. **Privacy first:** all processing and storage happen in the browser. No network calls with data, no analytics, no third-party scripts that see data. Only static app assets are fetched, from the app's own address (GitHub Pages), and cached for offline use.
2. **Never fabricate or silently modify:** original values are preserved; every standardization, flag, and manual decision is visible and traceable to a source row.
3. **Uncertain ≠ matched:** only confirmed matches count. Uncertain records are flagged and never counted until a user explicitly confirms them.
4. **Each person counted once**, and dependents are never counted as PNP personnel.
5. **Numbers reconcile everywhere:** every figure is computed from one dataset and cross-checked on screen (Section 8.3).
6. **Identifiers are text:** Badge Numbers and Member PINs are always stored/displayed/exported as text (no loss of leading zeros, no scientific notation).

---

## 4. Recommended technology

**Delivery model (decided): a standalone app delivered as ONE self-contained `index.html`, developed in and hosted from a GitHub repository (GitHub Pages, HTTPS) and installable as a PWA.** No framework, no backend. Everything (HTML, CSS, JavaScript, icons, libraries) is inlined in that one file; the tiny `manifest.webmanifest` and `sw.js` are deployed beside it so the app can be installed and updated (Section 4.1). A tagged-release copy of the single `index.html` still runs by double-click (`file://`) as an offline fallback.

| Concern | Choice | Reason |
|---|---|---|
| App code | **Vanilla JavaScript (ES2020+) with small native Web Components / template helpers; no React/Vue** | A single HTML file is required; keeps the file small and dependency-free. A light internal store + render helpers handle state and routing. |
| Styling | Hand-written modern CSS: CSS custom properties (tokens), CSS Grid/Flex, container queries, `prefers-color-scheme`, `dvh` units | Modern app look and mobile-first responsiveness without a CSS framework. |
| Icons / fonts | Inline SVG icon set; system UI font stack (no external fonts) | Works offline; no network requests. |
| Routing | Hash routes (`#/summary`, `#/matched`, …) | Works from `file://` and any static host. |
| Excel read | SheetJS (`xlsx`) **inlined**, run inside a Web Worker created from a Blob URL | Parse 14k+ rows without freezing the UI; works in a single file. |
| Excel write | ExcelJS (inlined) or SheetJS write build, whichever supports formulas + styles + text-format cells; lazy-initialized only when exporting | Needed for live formulas, frozen panes, highlights. |
| Storage | **IndexedDB** (thin native wrapper, no library) for datasets; `localStorage` only for tiny settings (theme, last dataset, reviewer name) | Handles tens of thousands of rows per dataset. |
| Matching | Plain JS in a Web Worker (Blob URL); own Levenshtein / token-sort implementation | Keeps UI responsive. |
| Table | Custom virtualized table (row windowing) + card list on mobile | Smooth scrolling with 10k+ rows on mobile. |
| Offline / PWA | Works fully offline once opened (all code inline). Installability (home-screen/desktop icon) comes from `manifest.webmanifest` + `sw.js`, **deployed with every GitHub Pages release** beside `index.html`; the app still runs as a plain page without them (e.g. the `file://` fallback). Icons are inlined as data URIs. | A service worker and manifest cannot be embedded in the HTML file itself, so they are separate small files; the app never depends on them to work. |
| Tests | Node-based unit tests for the pure core (normalizer/matcher/classifier) with the reference dataset; Playwright e2e against the single file | See Section 12. |

**Build/delivery note:** source is developed as small modules for maintainability, then a simple script (no framework) **bundles them into the single `index.html`**; the bundle script is part of the repo. File-size budget: ≤ 3 MB (libraries dominate).

**Browser caveat:** IndexedDB is per origin. The supported way to run the app is the **GitHub Pages address (HTTPS) or the installed PWA**. If the same `index.html` is opened from `file://` (release-asset fallback, USB), some browsers (notably Safari) restrict or isolate storage and the data is tied to that file path; the app then shows a one-time notice recommending the web address or installed app, plus a backup prompt. **Data is never shared between origins** (a `file://` copy and the Pages copy are separate); use Export/Import backup (6.9) to move data.

Performance targets: parse + match both files (≈10k and ≈14k rows) in **< 15 s** on a mid-range laptop and **< 40 s** on a mid-range phone; UI interactions < 100 ms.

### 4.1 GitHub repository, hosting and releases (decided)
- **Repository:** source modules, bundle script, tests, `specs.md` and the CI workflow. Use a **private** repository if the GitHub plan allows Pages on private repositories; on GitHub Free, Pages requires a **public** repository, which is acceptable only because the repo holds no data (section 12.1 contains aggregate PRO 11 figures only, no names; remove them from the public copy if you prefer). **Never commit data:** `.gitignore` blocks `*.xlsx`, `*.xls`, `*.csv` and backup `*.json`, and a CI step fails the build if any such file is tracked. Test fixtures are synthetic only.
- **Hosting:** GitHub Pages serves `dist/` (`index.html`, `manifest.webmanifest`, `sw.js`, icons) over HTTPS, deployed by a GitHub Actions workflow: lint → unit tests → bundle → e2e → deploy. All asset URLs and the service-worker scope are **relative**, so the app works under the `/<repo>/` sub-path or a custom domain.
- **Origin isolation (security) — decided: hosted on the owner's personal GitHub account:** the app is served from `https://<username>.github.io/<repo>/`. Browser storage is shared by every page on `<username>.github.io`, so **any other GitHub Pages site on this account could read this app's IndexedDB data**. Rule: publish **no other Pages site, and no other JavaScript the owner does not fully control, under this account** while the app holds real data. If that ever becomes necessary, move the app to a separate free GitHub account/organization or a custom domain used only for it, and move the datasets with Export/Import backup (6.9).
- **Pages visibility:** depending on the GitHub plan, a Pages site can be publicly reachable even when the repository is private. That is acceptable because the deployed files contain no data, but the app's URL should be treated as public.
- **Updates:** versioned service-worker cache; a new deployment shows an "Update available — reload" banner, applied only when the user agrees and no import or dialog is running. Schema migrations run when the database opens and are preceded by an offer to export a backup. The version number is shown in About.
- **Releases:** each tagged release attaches the single `index.html` plus a SHA-256 checksum, for offline or `file://` use.
- **Supply chain:** `main` is branch-protected (reviewed merges, 2FA for maintainers) because anyone who can change the code can change what handles personnel data; libraries (SheetJS, ExcelJS) are vendored at pinned versions with recorded checksums; **no runtime CDN requests**.

---

## 5. Information architecture and navigation

### 5.1 Layout
- **Desktop (≥1024 px):** persistent **left side panel** (collapsible to icon-only) + top bar + content area.
- **Tablet (640–1023 px):** icon-only side rail, expandable as overlay.
- **Mobile (<640 px):** side panel becomes a **slide-in drawer** (hamburger) plus a **bottom navigation bar** for the 4 most-used modules (Summary, Matched, Review, More). Content is single-column; tables switch to **card lists** with filters in a bottom sheet.

### 5.2 Side panel (modules)
Each module = one worksheet of the Excel output, in this order:

| # | Module (tab name, kept identical to Excel) | Route | Icon idea |
|---|---|---|---|
| — | **Datasets** (workspace manager, Section 6.11) | `#/datasets` | layers |
| 0 | **Import** (home until the active dataset has data) | `#/import` | upload |
| 1 | **Enrollment Summary Report** | `#/summary` | gauge/clipboard |
| 2 | **Matched PNP Personnel** | `#/matched` | users-check |
| 3 | **Not Found in PNP Alpha List** | `#/not-in-alpha` | user-x |
| 4 | **Not Found in YAKAP Registration** | `#/not-in-yakap` | file-x |
| — | **Dependents** (additional module, Section 6.12; exported as a 7th sheet) | `#/dependents` | users |
| 5 | **Facility Breakdown** | `#/facilities` | hospital |
| 6 | **Data Validation** | `#/validation` | shield-check |
| — | **Settings** | `#/settings` | cog |

Each side-panel item shows a **count badge** (e.g. Not Found modules show the number of records needing action). A teal dot indicates unresolved items.

### 5.3 Top bar
App name/logo, **dataset switcher** (dropdown/bottom sheet showing the active dataset, e.g. "PRO 11 · Dec 2026", with quick switch, "New dataset…" and "Manage datasets"), global search (name, badge, PIN) scoped to the active dataset, **refresh status + Refresh data button ("Updating…" → "Valid · refreshed 17:07"; shows pending count only if auto-refresh is off, 6.7.2)**, theme toggle (Light / Dark / Auto), and an overflow menu (Export, Replace data, Clear all data).

---

## 6. Functional requirements

### 6.1 Module: Import
**FR-IMP-1** Two drop zones (drag-and-drop and file picker, camera roll/file app on mobile): "PNP Alpha List" and "YAKAP Registration List". Accept `.xlsx`, `.xls`, `.csv`.
**FR-IMP-2** On selection, parse the **first sheet**, show a preview (first 5 rows), row count, and detected column mapping.
**FR-IMP-3 Column mapping (case/space/underscore-insensitive):**

PNP Alpha List expected columns: `Rank`, `Last Name`, `First Name`, `Middle Name`, `Qualifier`, `Badge Number`, `PStatus`, `Sub Unit`. Ignore empty/unnamed columns (the sample has an empty 3rd column).

YAKAP Registration expected columns: `MEMBER_PIN`, `FIRSTNAME`, `MIDDLENAME`, `LASTNAME`, `SEX`, `BIRTHDAY`, `BGY_NAME`, `MUN_NAME`, `PROV_NAME`, `MARI`, `EMP_NAME`, `YAKAP_MEMBER`, `YAKAP_FACILITY_NAME`, `WITH_FPE`.

**FR-IMP-4** If required columns are missing (Alpha: Last/First/Middle Name; YAKAP: LASTNAME, FIRSTNAME, MIDDLENAME, YAKAP_MEMBER, YAKAP_FACILITY_NAME, WITH_FPE, MEMBER_PIN), show a mapping dialog so the user can map manually; block processing until required fields are mapped.
**FR-IMP-5** All cells are read **as text** (Badge Number, Member PIN preserved as-is; dates read as dates for BIRTHDAY). Do not pad or alter PINs; flag 11-digit PINs (probable lost leading zero) in Data Validation.
**FR-IMP-6** Inputs for the run: **Unit name** (default "PRO 11"), **Period** (date picker, 6.11) and **Prescribed Total Strength** (default 10,206; editable; stored in Settings).
**FR-IMP-7** "Process" button runs validation + matching in a Web Worker with a progress bar and cancel. The app never auto-merges into previous results silently: if data already exists, offer **Replace** or **Replace and keep previous manual decisions** (Section 7.5).
**FR-IMP-8** Each import is stored with file name, size, row count, import timestamp, and a file hash (to detect re-uploading the same file).

### 6.2 Matching and validation engine (runs after Process)
Alpha List = official reference. Name key normalization applies to both lists:

**Normalization:** uppercase; strip diacritics (Ñ→N); map special characters (e.g. `Ǫ`→`Q`); remove punctuation; collapse spaces; trim. Extract name qualifiers (JR, SR, II, III, IV, VI, 2ND, 3RD) found at the end of last/first/middle names in either list. Treat `N/A` qualifier as empty.

**Why name-based:** the sample data shows `MEMBER_PIN` is not a reliable unique key (e.g. one value repeated 2,042 times) and YAKAP has no badge number. The engine must therefore never use MEMBER_PIN as a match key. (An optional, dormant ID tier T0 exists for a future YAKAP file that carries a badge number; see below.)

**Identifiers and badge numbers (decided):**
- **YAKAP has no reliable unique ID** (owner expectation, and the sample confirms `MEMBER_PIN` is unusable). Matching stays name-based; `MEMBER_PIN` is never a key.
- In the **PNP Alpha List, `Badge Number` is unique 1:1 for uniformed personnel. NUPs (Non-Uniformed Personnel, Rank = `NUP`) have no badge number.** In the PRO 11 sample: 10,206 rows, 0 duplicate badges, 535 blank badges (534 NUPs + 1 non-NUP record with a missing badge).
- Badge Number is therefore **not used to match against YAKAP**. It is used for: (a) the Alpha record's **stable identity** across re-imports (7.5); (b) exact **search and manual linking** (6.5, 6.12); (c) **uniqueness validation** (below); (d) identifying the **principal** of a dependent (6.12). NUPs are identified by Alpha row and normalized name key, and are displayed as "NUP (no badge)".
- **Validation:** duplicate non-blank Badge Number → **High** issue; blank Badge Number on a rank not in the *no-badge ranks* list (Settings, default `NUP`) → **Medium** issue; blank on a NUP → expected, counted as Info only.
- **Tier T0 (dormant):** if the user maps an optional YAKAP column to "Badge Number" in the mapping dialog, an exact badge match against the Alpha List is evaluated before T1 (**Confirmed**, unless the names differ strongly, then **Uncertain**). The UI shows nothing about T0 unless that column is mapped.

**Tiers (evaluated in order for each registration record):**

| Tier | Rule | Result |
|---|---|---|
| T0 (dormant) | Optional YAKAP badge column mapped and equal to an Alpha Badge Number | **Confirmed** (strong name mismatch → **Uncertain**) |
| T1 | Normalized `Last / First / Middle` equal, exactly one Alpha candidate | **Confirmed** |
| T2 | Equal after removing all spaces (e.g. `DE LA CRUZ` vs `DELACRUZ`) | **Confirmed** |
| T3 | Equal name, several Alpha records share that name → try qualifier to disambiguate; if still >1 | **Uncertain** ("multiple Alpha records share this name") |
| T4 | Equal name; Alpha has a qualifier but YAKAP has none | **Confirmed**, with info flag "qualifier on Alpha only (YAKAP has no qualifier field)" |
| T5 | Equal name; YAKAP has a qualifier but Alpha has none or a different one | **Uncertain** (qualifier conflict) |
| T6 | Same last + first, middle name missing/initial/truncated/different | **Uncertain** |
| T7 | Same last + middle, first name similar (typo/truncation, ratio ≥ 85) | **Uncertain** |
| T8 | Same first name and YAKAP middle = Alpha last (or last = middle) → possible married/maiden-name change | **Uncertain** |
| T9 | Whole-name token-sort similarity ≥ 85 | **Uncertain** |
| — | None of the above | **Not found in PNP Alpha List** |

- Thresholds (85, etc.) are constants exposed in Settings → Advanced, with defaults above.
- An uncertain record stores: candidate Alpha record(s), reason code, similarity score. Candidate search is restricted to Alpha records not already confirmed, but if none exist the engine may also report "possible duplicate of an already-matched person".
- **Duplicates:** if several YAKAP rows map to the same Alpha record, keep **one primary** (prefer `YAKAP_MEMBER = Yes`, else first row), count the person once, list the others as "Duplicate registration (not counted)". If the duplicates disagree on Member/Facility/FPE, raise **Conflicting enrollment records** (High severity).
- **Standardization:** `YAKAP_MEMBER` and `WITH_FPE` → `Yes` / `No` (accept YES/Y/TRUE/1 and NO/N/FALSE/0). Anything else (including blank) → `VERIFY` (highlighted); never assumed `No`.
- **Facility on a non-member** or **Member = Yes with blank facility** → flagged.

### 6.3 Module: Enrollment Summary Report
Prescribed format, computed live from the stored dataset:

| Ref. | Particulars | Value / Formula |
|---|---|---|
| A | Office | Unit name (e.g. PRO 11) |
| B | Total Strength | Prescribed strength (editable input; default 10,206) |
| C | Total Number Enrolled in YAKAP PhilHealth at PRO | Count of confirmed matched where Member = Yes and Facility Class = A |
| D | Total Number Enrolled … at Other Institutions/Hospitals | Same, Class = B |
| E | Total Number Enrolled in YAKAP PhilHealth | C + D |
| F | Percentage | (E / B) × 100, 2 decimals |
| G | Variance – Numerical | B − E |
| H | Percentage of Variance | (G / B) × 100, 2 decimals |

Guard: if B = 0 show "—" instead of dividing.

**Disclosures panel (below the table):**
- Alpha List actual count vs prescribed B; show the discrepancy (if any) **without changing B**.
- Confirmed matched personnel; of which Member = No; of which Member = VERIFY.
- Confirmed enrolled with **unclassified (Class C – For Verification)** facility, and the alternate percentage if they were included.
- Enrolled with FPE = Yes (information only; does not affect enrollment).
- Unmatched registration records (excluded) and how many are flagged as possible matches.
- **Dependents** recorded (not counted as personnel): total, of which YAKAP Member = Yes, and the number of principals; for information only (6.12).
- Alpha personnel with no registration record.
- Duplicate registrations excluded; conflicting enrollment records.
- A **reconciliation check** (green ✓ / red ✗) — Section 8.3.

**Desktop:** table + KPI cards (Enrolled, %, Variance) + donut chart (PNP vs Other vs Not enrolled). **Mobile:** KPI cards first, table below as a stacked list. Charts have text alternatives and use patterns/labels, not color alone.

**Report status strip (top of module):** shows **Updating…**, **Valid** (green ✓ with "Last refreshed" date/time and snapshot version), **Check failed** (red), or, in manual mode only, **Out of date** (amber, with pending count and the **Refresh data** button). All figures on this page are always taken from the last refreshed snapshot (6.7.2).

**Actions:** Refresh data, Export report (xlsx), Print / Save as PDF view (print stylesheet: summary only; the print header includes the "Last refreshed" stamp).

### 6.4 Module: Matched PNP Personnel
Columns in this exact order: **No., Rank, Last Name, First Name, Middle Name, Qualifier, Badge Number, PStatus, Sub Unit, Member PIN, YAKAP Member, YAKAP Facility Name, With FPE.**
Additional (can be toggled/hidden): Facility Classification, Validation Flag, Match Basis (Auto / Manual + tier), Alpha Row, YAKAP Row, Dependents (count).

- Personal data from the Alpha List; enrollment data from the YAKAP list.
- Table features: search, column filters (Rank, Sub Unit, PStatus, Member, With FPE, Classification, Flag, Match Basis), sort, virtualized scrolling, column visibility, density toggle.
- `VERIFY` values highlighted. Manually added records carry a visible "Manual" badge.
- **Row action: "Remove from matched" (undo a match)** — returns both records to their Not Found lists and logs the change (required so wrong manual decisions can be reversed).
- **Row action: "Edit facility classification override"** (see 6.7).
- Row details drawer (mobile: bottom sheet) shows both source records side by side.
- Counts shown in the header: total matched, enrolled, not enrolled.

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

### 6.6 Module: Not Found in YAKAP Registration (Alpha personnel with no registration)
Columns: **No., Rank, Last Name, First Name, Middle Name, Qualifier, Badge Number, PStatus, Sub Unit, Remarks, Alpha Row.**

- Rows whose **Remarks** mention a possible registration match are **highlighted yellow**, listing the YAKAP row(s)/names.
- **Action — "Add to Matched PNP Personnel"** on highlighted rows: opens the same comparison dialog (this Alpha record vs the candidate YAKAP record(s)), with identical confirmation, undo, reject, bulk and "link manually" behavior. Adding from either module produces the same result and keeps both lists consistent (a record cannot be in Matched and in a Not Found list at the same time).
- Filters: All / Possible matches / No candidate; Sub Unit; PStatus; Rank; search.
- Export of this list for follow-up ("who has not registered") with Sub Unit grouping.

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

### 6.8 Module: Data Validation
- **Reconciliation block** (Section 8.3).
- **Issue summary** (counts by type) and a **detailed issues table** with columns: Issue Type, Severity (High / Medium / Low / Info), Source (Alpha / YAKAP), Source Row, Name, Details, Suggested Action, Status (Open / Resolved / Dismissed).
- Issue types: Uncertain match; Duplicate registration (not counted); Conflicting enrollment records; Duplicate name in Alpha List; Duplicate within unmatched registrations; Qualifier on Alpha only (info); Facility for verification; Facility name variants; Member PIN not unique / 11-digit PINs; Alpha **duplicate Badge Number** (High) / blank Badge Number on a non-NUP rank (Medium; blank on NUP is Info only, 6.2) / blank Sub Unit / PStatus mix; Dependent whose principal no longer resolves after a re-import; Dependent that also resembles an Alpha personnel record; Missing/ambiguous Yes/No values; Alpha list lacking birthdate/sex (limitation note).
- Each row links to the record in its module. Users can mark issues Resolved/Dismissed with a note (informational types default to Dismissed-able). Resolved/dismissed state persists across re-imports where the issue key is identical.
- Filters by severity/type/status; export.

### 6.9 Settings
- Unit name, **period (date picker)** and prescribed total strength (per dataset); **default reviewer name** (free text, app-wide, editable at each manual action); **auto-refresh toggle** (default ON); **active dataset shortcut** to Datasets (6.11).
- Theme: **Light / Dark / Auto** (system); also remembered on first load before app boot (no flash).
- Facility classification rules and overrides (6.7); matching thresholds (Advanced); **no-badge ranks** (default `NUP`, 6.2); **dependent relationship list** (6.12); **"Refresh report automatically after each change"** toggle (default ON, 6.7.2).
- Data management: storage usage, **Export backup (.json)**, **Import backup**, **Delete all data** (typed confirmation).
- About / privacy statement: "All data stays in this browser. Nothing is uploaded."

### 6.10 Export
- **Full report `.xlsx`** with the same six worksheets and names as the original deliverable, **plus a seventh `Dependents` sheet** (columns per 6.12.4); Summary uses **live Excel formulas** referencing the other sheets (COUNTIFS etc.); identifiers stored as text; frozen headers; filters; yellow highlight on possible-match rows; manual matches flagged.
- Per-module **CSV** export (UTF-8 with BOM for Excel).
- Exports reflect the **last refreshed snapshot** (including manual decisions applied at that refresh) and are blocked while the report is not Valid (reconciliation failed, or changes pending in manual mode; 6.7.2). The workbook's Summary sheet states "Last refreshed: <timestamp>". File name pattern: `YAKAP_Enrollment_Report_<Unit>_<YYYY-MM-DD>.xlsx`.
- Export is generated entirely in the browser. The workbook includes a "Reviewed by" column (reviewer name and note) for manual matches.

### 6.11 Module: Datasets (workspaces with switcher)
The app keeps **many independent datasets** on the same device, e.g. one per unit (PRO 11, PRO 12…) and/or per period (Dec 2026, Jan 2027 snapshots).

- **Dataset** = unit name, **period (date)**, prescribed strength, the two imported files, all matches/dependents/decisions/overrides/snapshots/audit log. Nothing is shared between datasets (facility overrides and rules are **per dataset**, with an option to copy them when creating a new one).
- **Period (decided: date picker):** the period is chosen with a **date picker** (the data's "as of" date; default today), stored as an ISO date (`YYYY-MM-DD`). The app derives the label from it: month + year (e.g. "Dec 2026") in the switcher and lists, the full date (`11 Dec 2026`) on the Datasets page and in exports. There is no free-text period, so datasets sort chronologically and Compare can order them. Native `<input type="date">` where supported, otherwise three selects (day / month / year). Creating a dataset for the same unit and month as an existing one shows a warning (allowed).
- **Switcher:** top-bar dropdown (mobile: bottom sheet) lists datasets with unit, period, last refreshed and enrolled %; selecting one reloads all modules for it. The last-used dataset opens on next launch. Search/filter when many exist.
- **Datasets page:** card/table list showing for each dataset: name, unit, period, created/last modified, record counts, **KPIs (E, F %, G)**, status (Valid / Check failed / No data), storage size. Actions: **Open, Rename/edit details, Duplicate** (copies data and decisions — handy for starting next month from last month's decisions), **New dataset** (blank, optionally "copy settings, facility rules and overrides from…"), **Archive/Unarchive**, **Export backup (.json)**, **Delete** (typed confirmation).
- **Compare (v1 light):** select two datasets of the same unit to see a side-by-side of C, D, E, F, G, H and the change (Δ) — read-only.
- Per-dataset guard: a dataset cannot be deleted while it is the only one; deleting the active dataset switches to the most recent other one.
- Global Settings (theme, reviewer name default, auto-refresh default) are app-wide; Unit name, prescribed strength and facility rules are per dataset.
- Re-import into an existing dataset follows 7.5; a new period should normally be a **new dataset** (Duplicate then re-import).

### 6.12 Module: Dependents
**Purpose.** The YAKAP Registration List may contain **PNP dependents** (for example spouse, children or parents of personnel). They are not in the Alpha List, so they land in "Not Found in PNP Alpha List". This module lets a reviewer record such a person as a **dependent of a specific PNP personnel member (the principal)**, so the record is explained, leaves the unresolved list, and is **never counted as personnel**.

#### 6.12.1 Rules
- **Manual and user-confirmed only.** The app may *suggest* principals (6.12.3) but never links automatically.
- Dependents are **not personnel**: they are excluded from B–H, Matched, Not Found in YAKAP Registration and the Facility Breakdown; they are disclosed separately (6.3).
- One principal per dependent; a principal can have many dependents. The principal need not be registered in YAKAP himself/herself.
- A YAKAP record already in **Matched** (confirmed as personnel) cannot be added as a dependent: a conflict warning offers "Remove from matched" first. A record that is a flagged *possible match* to an Alpha record shows a warning with "Review possible match" first.
- Source YAKAP values are never modified. The principal is stored by reference (`alphaId`); NUP principals are supported (no badge number needed).

#### 6.12.2 Add flow
Three entry points, one dialog:
1. **From Not Found in PNP Alpha List:** row action "Add as Dependent" (and bulk: several selected rows linked to the **same principal**, with the relationship chosen per row).
2. **From the Dependents module:** "Add dependent" button; search the unmatched YAKAP records by name, PIN or barangay, then pick the principal.
3. **From the principal side:** the Matched / Not Found in YAKAP detail drawer has a "Dependents" section with "Add dependent" (pick the principal first, then search YAKAP records).

**Dialog** (mobile: full-screen sheet): the full YAKAP record (all 14 fields, including SEX, BIRTHDAY, MARI, address) next to the **principal picker**, which searches the Alpha List by **Badge Number (exact)**, name, or Sub Unit, and shows Rank, name, Badge Number (or "NUP (no badge)"), Sub Unit, PStatus, whether the principal is matched/enrolled, and how many dependents are already linked. Fields: **Relationship** (required: Spouse, Child, Parent, Sibling, Other + required text; list editable in Settings), **Reviewer name** (required, free text), a required checkbox "I verified this person is a dependent of the selected personnel", and an optional note.
On confirm: the record moves to Dependents and leaves "Not Found in PNP Alpha List"; the audit log records reviewer, principal, relationship and time; a toast offers **Undo**; the report refreshes per 6.7.2 (only the dependents disclosure and the reconciliation term change; C–H are unaffected).

#### 6.12.3 Suggested principals (assistive only)
For a YAKAP record the dialog lists up to 10 suggested principals, each with a reason chip, ranked and never preselected:
- **S1** Alpha Last Name = dependent's Last Name (spouse, child, father, sibling).
- **S2** Alpha Middle Name = dependent's Last Name (the dependent may be the personnel's mother).
- **S3** Alpha Last Name = dependent's Middle Name (the dependent may be a child of female personnel).
Surnames are common, so suggestions are a shortcut, not evidence; the user can always search by badge number or name.

#### 6.12.4 Module screen
- **Table columns:** No., Dependent (Last, First, Middle), Sex, Birthday, Relationship, **Principal** (Rank, Name, Badge Number), Principal Sub Unit, Member PIN, YAKAP Member, YAKAP Facility Name, With FPE, Reviewed by, Date added, YAKAP Row, Alpha Row. A **group-by-principal** view (cards, mobile-friendly) lists each principal with their dependents.
- **Filters/search:** Relationship, YAKAP Member, Sub Unit, Reviewer; search by dependent name, principal name or badge number.
- **Header counts:** total dependents, of which YAKAP Member = Yes, principals with dependents, counts per relationship. The side-panel badge shows the total.
- **Row actions:** edit relationship/note, **change principal**, **remove dependent** (the record returns to Not Found in PNP Alpha List; reviewer name required; Undo toast). All actions write to the audit log.
- **Export:** a seventh `Dependents` sheet in the workbook and a CSV, with the columns above.

#### 6.12.5 Re-import and validation
Dependent links are re-applied on re-import when both the YAKAP record and the principal still resolve (7.5); otherwise they appear in "Decisions not carried over" and as a Data Validation issue ("Dependent without a principal").

---

## 7. Data model (IndexedDB)

Database `yem-db`, versioned with migrations. **Every dataset-scoped store carries a `datasetId` (compound keys `[datasetId, id]`, indexed) so datasets are fully isolated and can be exported or deleted independently.**

| Store | Key | Main fields |
|---|---|---|
| `datasets` | `datasetId` | `name`, `unit`, `periodDate` (ISO date from the date picker; month label derived), `prescribedStrength`, `createdAt`, `updatedAt`, `archived`, `lastSnapshotVersion`, `kpi` (cached E, F, G for the list) |
| `appSettings` | key | `theme`, `reviewerName` (last used), `autoRefresh` (default true), `lastDatasetId` |
| `imports` | `id` | `kind` (alpha/yakap), `fileName`, `size`, `hash`, `rows`, `importedAt`, `columnMap` |
| `alpha` | `id` (`a:<row>`) | original fields (`rank, lastName, firstName, middleName, qualifier, badge, pstatus, subUnit`), normalized keys (`nLast, nFirst, nMiddle, nQual, key, ckey`), `srcRow` |
| `yakap` | `id` (`y:<row>`) | all 14 original fields as text (`memberPin, firstName, …, withFpe`), normalized name keys, standardized `memberStd`, `fpeStd`, `facilityNorm`, `srcRow` |
| `matches` | `yakapId` | `alphaId`, `basis` (`auto`/`manual`), `tier`, `reason`, `score`, `isPrimary`, `flags[]`, `note`, **`reviewer`** (required when `basis=manual`), `decidedAt` |
| `dependents` | `yakapId` | `principalAlphaId`, `relationship` (spouse/child/parent/sibling/other), `relationshipOther`, **`reviewer`** (required), `note`, `createdAt`, `updatedAt` |
| `candidates` | `yakapId` + `alphaId` | `kind` (`personnel`/`principal`), `reason`, `score`, `status` (`open`/`rejected`/`accepted`) |
| `facilityRules` | `id` | `type` (startsWith/contains/exact), `pattern`, `class`, `enabled`, `isDefault` |
| `facilityOverrides` | `facilityNorm` | `class` (A/B/C), `autoClass` (original rule-based class), `reason`, `reference`, `changedAt`, `history[]` (previous class, new class, reason, timestamp, records affected) |
| `snapshots` | `version` | `refreshedAt`, computed figures (B–H, disclosures, per-facility counts, reconciliation results), `rulesHash`, `inputsHash`; last N (default 10) kept for "Undo last refresh" |
| `pendingChanges` | auto id | `type` (facility-class / rule / manual-match / remove-match), `ref`, `from`, `to`, `note`, `createdAt`; drives the "Report out of date" state, cleared on Refresh. `facilityOverrides` also carries `pending` and `appliedInSnapshot`. |
| `issues` | `issueKey` | `type`, `severity`, `source`, `srcRow`, `details`, `status`, `note` |
| `auditLog` | auto id | `ts`, `action` (import, auto-match, manual-add, remove-match, dependent-add, dependent-edit, dependent-remove, reject, override, refresh, delete-all…), `ids`, `reviewer`, `note` |
| `settings` | `datasetId` + key | per-dataset: `thresholds`, facility rule options, `noBadgeRanks` (default `["NUP"]`), `relationships`, … (unit name and strength live in `datasets`) |

Rules:
- Original uploaded values are stored **unchanged**; normalized/standardized values are separate fields.
- A YAKAP record can be in at most one `matches` row as primary; an Alpha record can be in at most one primary match (duplicates are `isPrimary=false`). A YAKAP record cannot be in both `matches` and `dependents`; a dependent has exactly one principal and a principal may have many dependents. `alpha.badge` is indexed but **not** a unique index (duplicates must be importable so Data Validation can flag them).
- Module record lists are live **derived queries** from `alpha`, `yakap`, `matches`, `candidates`, rules/overrides. The **aggregated report figures** (Summary, Facility Breakdown totals, Data Validation counts) are produced by the **Refresh** pipeline from a single consistent state and stored as a `snapshot`, so a report is either fully valid or visibly out of date — never a mix.
- Persist request (`navigator.storage.persist()`) at first import to reduce eviction risk; show a storage-usage meter and a notice that clearing site data deletes the app's data (recommend backup export).

### 7.5 Re-import behavior
- Records are re-identified by a **stable key**: Alpha records by **Badge Number when present** (unique 1:1), otherwise (NUPs) by normalized name key + qualifier; YAKAP records by normalized name key + qualifier, plus MEMBER_PIN + birthday when available.
- "Replace and keep decisions": manual matches, **dependent links**, rejections, overrides and dismissed issues are re-applied where the keys still resolve; otherwise they are listed in a "Decisions not carried over" report.
- "Replace and start fresh": clears derived state, keeps settings.

---

## 8. Calculations and integrity

### 8.1 Definitions
- **Confirmed personnel:** a matched (auto-confirmed or manually added) Alpha ↔ YAKAP pair, one per person.
- **Enrolled:** confirmed personnel with `YAKAP_MEMBER = Yes`. FPE is irrelevant to enrollment.
- **C / D:** Enrolled with Class A / Class B facility. Class C is disclosed separately and is excluded from C and D until classified.
- **Dependent:** a YAKAP registration record that is not PNP personnel and is linked to a PNP personnel member (the principal) by a user-confirmed decision. Dependents are not part of Confirmed personnel, B, or Enrolled (C/D/E).

### 8.2 Formulas
`E = C + D`, `F = E / B × 100`, `G = B − E`, `H = G / B × 100`; two decimals; B comes from Settings (never overwritten by the Alpha count).

### 8.3 On-screen reconciliation (must show ✓)
1. `YAKAP rows = confirmed matched + duplicate registrations + dependents + Not Found in PNP Alpha List` (incl. uncertain).
2. `Alpha rows = confirmed matched + Not Found in YAKAP Registration`.
3. `Facility Breakdown total = C + D + (Class C enrolled)`.
4. `Alpha count − B` shown as discrepancy (informational).
5. `Pending changes = 0` (otherwise the report is flagged **Out of date**; see 6.7.2).
If any check fails or changes are pending, show a banner and block export until resolved/refreshed (or allow "export anyway" with a warning stamped into the file).

---

## 9. UX and visual design

### 9.1 Design principles
Clear, calm, data-dense but legible; mobile-first (design 360 px first, then scale up); one primary action per screen; destructive actions require confirmation and offer undo; empty states always explain the next step.

### 9.2 Color system — teal-green palette (CSS variables; tokens, not hard-coded colors)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F4FAF9` | `#0B1514` | App background |
| `--surface` | `#FFFFFF` | `#122120` | Cards, panels |
| `--surface-2` | `#E6F4F1` | `#1A2E2C` | Table header, hover |
| `--border` | `#CFE5E1` | `#264442` | Dividers |
| `--text` | `#0F2422` | `#E3F3F0` | Primary text |
| `--text-muted` | `#4C6A66` | `#93B3AE` | Secondary text |
| `--primary` | `#0F8B7F` | `#2CC4B2` | Buttons, links, active nav |
| `--primary-strong` | `#0B6B62` | `#5FD9CA` | Hover/pressed |
| `--on-primary` | `#FFFFFF` | `#06201D` | Text on primary |
| `--accent` | `#14B8A6` | `#2DD4BF` | Highlights, charts |
| `--success` | `#1E8E5A` | `#4CC38A` | ✓ states |
| `--warning-bg` (possible match, yellow) | `#FFF4C2` | `#4A3F10` | Yellow highlight rows |
| `--warning` | `#B7791F` | `#E8B94A` | Warning text/icons |
| `--danger` | `#C0392B` | `#F07167` | Errors, destructive |

Requirements: WCAG 2.1 **AA** contrast (verify all pairs); status is never conveyed by color alone (icons + text labels); the yellow highlight is the same semantic in both themes.

### 9.3 Theme behavior
Three options: **Light, Dark, Auto** (follows `prefers-color-scheme`, updates live). Choice stored in `localStorage`; an inline script sets the theme class before first paint (no flash). Charts, tables and dialogs all consume tokens.

### 9.4 Typography and spacing
System UI font stack (or Inter, self-hosted); base 16 px; tabular numerals for figures; 4-px spacing scale; 8/12/16 px radii; touch targets ≥ 44 × 44 px.

### 9.5 Components
App shell (drawer/rail/side panel), KPI card, data table (virtualized) + mobile card list, filter chips + bottom-sheet filters, comparison dialog (two columns on desktop, stacked on mobile), toast with Undo, file dropzone with progress, stepper (Upload → Validate → Review → Report), badge/chip set (Auto, Manual, Possible match, Verify, Dependent, Class A/B/C), skeleton loaders, empty states, confirm dialogs.

### 9.6 Responsive behavior
| Breakpoint | Behavior |
|---|---|
| < 640 px | Drawer + bottom nav; cards instead of tables; filters in bottom sheet; sticky primary action bar. |
| 640–1023 px | Icon rail; compact tables with horizontal scroll and sticky first columns. |
| ≥ 1024 px | Full side panel; full tables; side-by-side comparison dialog. |

### 9.7 Accessibility
Keyboard navigable (focus order, visible focus ring, skip link); ARIA roles for table, dialog, tabs and live regions (toasts, progress); screen-reader labels for icons and chips; respects `prefers-reduced-motion`; text resizable to 200%.

---

## 10. Non-functional requirements

| Area | Requirement |
|---|---|
| **Privacy/security** | No data in network requests; CSP meta tag suited to a single-file app (`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; worker-src 'self' blob:; manifest-src 'self'; connect-src 'none'`), which also blocks any outbound request (GitHub Pages cannot send custom HTTP headers, so the policy is delivered by `<meta>`; `'self'` is needed only so the service worker and manifest can load, see 4.1); no third-party scripts, fonts, or analytics; no logging of personal data to console; file contents never placed in URLs. |
| **Data protection notice** | Visible first-run notice about handling personnel/PhilHealth data confidentially and that data lives only in this browser/device; recommend using a trusted device and clearing data when done. **No app lock in v1 (owner decision)**; the notice and "Delete all data" / per-dataset delete are the safeguards. |
| **Performance** | See Section 4; virtualized lists; matching in Web Worker; chunked IndexedDB writes. |
| **Reliability** | Import is atomic (all-or-nothing); crash/refresh during processing leaves the previous dataset intact; manual decisions saved immediately. |
| **Offline** | Fully functional offline because all code is inside the single HTML file; installable as a PWA from the GitHub Pages deployment, which ships the manifest and service worker (4.1). |
| **Browser support** | Latest 2 versions of Chrome, Edge, Firefox, Safari (incl. iOS Safari 16+); graceful message if IndexedDB is unavailable (private mode). |
| **Localization** | English UI; Philippine date format `DD MMM YYYY` displayed, ISO in exports. |
| **Maintainability** | Source split into small plain-JS (JSDoc-typed) modules: `parser`, `normalizer`, `matcher`, `dependents`, `classifier`, `reports`, `exporter`, `storage`, `ui`, bundled into one `index.html` by a build script; pure functions for matching/classification so they are unit-testable. |
| **Modern look & feel** | App-like experience in a single file: smooth route/sheet transitions (respecting reduced motion), skeleton loaders, bottom sheets, toasts, sticky headers, subtle elevation, rounded cards, consistent iconography, and installable app chrome (standalone display mode, theme-color matching the active theme). |

---

## 11. Suggested project structure

```
/.github/workflows  CI: lint, unit tests, bundle, e2e, deploy to GitHub Pages; fails if data files are tracked
.gitignore             blocks *.xlsx, *.xls, *.csv, backup *.json (no data in the repo)
/src
  /app            shell, hash router, theme, dataset switcher
  /modules        datasets, import, summary, matched, not-in-alpha, not-in-yakap, dependents, facilities, validation, settings
  /core
    parser/       xlsx/csv parsing, column mapping
    normalizer/   name + qualifier normalization
    matcher/      tiers T1–T9, duplicate/conflict handling
    classifier/   facility rules + overrides
    reports/      summary calculations, reconciliation, snapshots, auto-refresh
    exporter/     xlsx + csv
  /storage        IndexedDB wrapper, migrations, backup/restore
  /workers        parse + match worker sources (inlined as Blob workers)
  /ui             design tokens (CSS), components, icons (inline SVG)
  /vendor         SheetJS / ExcelJS (inlined at build)
  /tests          unit + e2e + fixtures
/build            bundle script -> dist/index.html (+ manifest.webmanifest, sw.js, icons) deployed by GitHub Pages
```

---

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

## 13. Delivery plan (suggested)

| Phase | Deliverables |
|---|---|
| **P0 – Foundation** | GitHub repository, `.gitignore` data guard, CI + GitHub Pages deploy workflow, single-file bundle script, design tokens + theming, app shell/navigation, hash router, IndexedDB schema with datasets and the dataset switcher. |
| **P1 – Import & engine** | Parsing, column mapping, normalization, matcher tiers, classification, validation issues; unit tests against the reference dataset. |
| **P2 – Modules (read-only)** | Summary, Matched, both Not Found lists, Facility Breakdown, Data Validation, with virtualization and mobile card views. |
| **P3 – Manual resolution** | Comparison dialog with reviewer name, Add/Reject/Remove/Undo, bulk actions, audit log, facility reclassification, **auto-refresh** pipeline + snapshots, re-import with kept decisions, **Dependents module (6.12)**. |
| **P4 – Export & settings** | XLSX/CSV export with formulas, backup/restore, facility rule editor, Datasets page (duplicate, compare, archive), manifest + service worker (PWA install and update prompt) deployed with GitHub Pages. |
| **P5 – Hardening** | Accessibility pass, performance tuning on phones, e2e tests, privacy/CSP review. |

---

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
