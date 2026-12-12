# YAKAP Enrollment Monitor User Manual

## 1. About this manual

This manual describes the current YAKAP Enrollment Monitor application: its purpose, screens, operating procedures, report logic, safeguards, exports, and recovery steps. It is intended for:

- data analysts and PNP administrators who import, review, correct, and export enrollment reports;
- unit commanders and reviewers who view summaries and facility distributions;
- users responsible for maintaining local datasets and backups.

The application is local-first. It has no user account, backend service, cloud synchronization, or direct connection to PhilHealth. Uploaded data is processed and stored in the current browser.

## 2. Application overview

### 2.1 Purpose

YAKAP Enrollment Monitor compares two source lists:

1. **PNP Alpha List** — the reference list of personnel belonging to the unit.
2. **YAKAP Registration List** — the PhilHealth/YAKAP registration and enrollment records.

The app:

- validates the two imports;
- matches registration records to Alpha personnel;
- identifies uncertain and unmatched records;
- classifies enrollment facilities as Class A, B, or C;
- allows reviewer-verified manual decisions;
- records dependents separately from personnel;
- produces a reconciled enrollment summary;
- exports an Excel report, CSV reports, and JSON backups.

### 2.2 Main outputs

The principal report figures are:

| Reference | Meaning |
|---|---|
| A | Office/unit name |
| B | Prescribed total strength |
| C | Confirmed YAKAP members enrolled at Class A PNP facilities |
| D | Confirmed YAKAP members enrolled at Class B other facilities |
| E | Total enrolled personnel, calculated as `C + D` |
| F | Enrollment percentage, calculated as `E / B × 100` |
| G | Numerical variance, calculated as `B - E` |
| H | Variance percentage, calculated as `G / B × 100` |

If prescribed strength is zero, percentage values are shown without an attempted division.

### 2.3 Important boundaries

The app does not:

- change the original imported source values;
- send personnel data to a server;
- directly edit the PNP Alpha List or YAKAP Registration List source records;
- automatically identify a registration as a dependent;
- count dependents as PNP personnel;
- provide user accounts, passwords, an app lock, or multi-user collaboration;
- integrate with PhilHealth or any external API.

## 3. Privacy, storage, and device rules

### 3.1 Where data is stored

All app data is stored in the browser's IndexedDB storage for the current device and browser profile. A first-use confidentiality notice appears and should be acknowledged only when the app is being used on an appropriate, trusted device.

Different datasets are isolated from one another. A dataset includes:

- its Alpha and YAKAP imports;
- imported source metadata;
- matches and reviewer decisions;
- dependents;
- facility rules and overrides;
- snapshots;
- validation issues;
- report settings and history.

### 3.2 Browser and address limitations

Browser storage is tied to:

- the browser;
- the browser profile;
- the site address or file location.

The hosted app and a downloaded `file://` copy do not share the same stored data. Changing browsers, devices, browser profiles, or URLs can make existing data appear unavailable.

The PWA/offline features require a hosted HTTPS site. A local `file://` copy can still be used, but its storage remains separate and service-worker updates are unavailable.

### 3.3 Safe-use practices

1. Use only a trusted workstation or mobile device.
2. Do not leave an open session unattended in a public location.
3. Export JSON backups before clearing browser data, changing browsers, or moving to another device.
4. Use the app's deletion controls when data must be removed.
5. Treat exported Excel, CSV, and JSON files as confidential.
6. Protect backup and report files using approved organizational storage rules.

The app has no lock screen or user authorization system.

## 4. Navigation and screen behavior

### 4.1 Main navigation

The left navigation provides these sections:

1. **Datasets**
2. **Import**
3. **Enrollment Summary Report**
4. **Matched PNP Personnel**
5. **Not Found in PNP Alpha List**
6. **Not Found in YAKAP Registration**
7. **Dependents**
8. **Facility Breakdown**
9. **Data Validation**
10. **Settings**

On desktop, the navigation is a sidebar. It can be collapsed to an icon rail. On smaller screens, it becomes a drawer opened from the menu button. A mobile bottom bar provides quick access to Summary, Matched, Review, and Datasets/More.

### 4.2 Top bar

The top bar contains:

- the current page name;
- the active unit and period;
- the active dataset selector;
- **Refresh**;
- **Auto-refresh: On/Off**;
- the Light/Dark/Auto theme selector;
- navigation-collapse controls.

Count badges appear beside the modules that track records needing attention.

### 4.3 Common page elements

Most report modules show:

- the reporting period near the page heading;
- a context-specific heading or action;
- an export bar when a snapshot exists;
- count cards or status strips;
- responsive data tables.

Empty states explain what to do next, often with a link to Import.

### 4.4 Table controls

Report tables provide the following controls:

- **Search** — searches the displayed record fields.
- **Filters** — displays dropdowns specific to that module.
- **Reset filters** — clears only the active table filters.
- **Column sorting** — select a table heading to sort ascending or descending.
- **Columns** — show or hide available columns.
- **Compact density** — switch between comfortable and compact row spacing.
- **Record selection** — select a row or record card to open its details and available actions.

On narrow screens, tables are displayed as stacked record cards and filters are grouped in a collapsible panel.

## 5. Getting started

### 5.1 Create the first dataset

1. Open **Datasets**.
2. Select **New dataset** or **Create dataset**.
3. Enter:
   - unit name;
   - reporting/as-of date;
   - prescribed strength.
4. If other datasets exist, optionally copy settings, facility rules, and overrides from an existing dataset.
5. Select **Create dataset**.

The period is entered as a date. The app displays a short month/year label in the switcher and a full date on the Datasets page and reports.

If the same unit and month already have a dataset, the app asks for confirmation before allowing another dataset.

### 5.2 Normal monthly workflow

For a new reporting period:

1. Duplicate the previous period's dataset when you want to retain its data, rules, and decisions as a starting point.
2. Edit the duplicated dataset's date and other details.
3. Open **Import**.
4. Upload the updated PNP Alpha List and YAKAP Registration List.
5. Choose the mapping and replacement option.
6. Process the files.
7. Review all possible matches and validation issues.
8. Confirm or reject manual decisions.
9. Review facility classification.
10. Record verified dependents.
11. Confirm that the Summary and reconciliation status are valid.
12. Export the workbook or required CSV.
13. Create a JSON backup.

For a one-time correction inside the same period, re-import into the existing dataset and select **Replace & keep decisions** when prior verified decisions should be carried forward.

## 6. Importing source files

### 6.1 Supported file formats

The Import page accepts:

- `.xlsx`
- `.xls`
- `.csv`

Only the first worksheet of a workbook is parsed. For CSV files, the file's tabular contents are treated as the first sheet.

### 6.2 Run details

Before processing, review:

- **Unit name**
- **Period**
- **Prescribed total strength**

These values define the current report. Prescribed strength is not replaced automatically by the actual number of Alpha rows.

### 6.3 Select both files

The PNP Alpha List and YAKAP Registration List have separate drop zones. For each:

1. Drag a file into its drop zone, or select **Choose file**.
2. Wait for the file preview.
3. Review the detected row count and column mapping.
4. Select **Review mapping** if fields were detected incorrectly.

The preview displays a small number of source rows and detected fields.

### 6.4 Required Alpha columns

The expected PNP Alpha fields are:

- Rank
- Last Name
- First Name
- Middle Name
- Qualifier
- Badge Number
- PStatus
- Sub Unit

`Last Name`, `First Name`, and `Middle Name` must be mapped.

### 6.5 Required YAKAP columns

The expected YAKAP fields are:

- MEMBER_PIN
- FIRSTNAME
- MIDDLENAME
- LASTNAME
- SEX
- BIRTHDAY
- BGY_NAME
- MUN_NAME
- PROV_NAME
- MARI
- EMP_NAME
- YAKAP_MEMBER
- YAKAP_FACILITY_NAME
- WITH_FPE

The required mappings are:

- Last Name
- First Name
- Middle Name
- Member PIN
- YAKAP Member
- Facility Name
- With FPE

An optional YAKAP Badge Number mapping enables the T0 badge-assisted matching tier. It is not normally required.

### 6.6 Manual column mapping

If required columns are not detected:

1. Use the mapping dialog that opens automatically, or select **Review mapping**.
2. Match each required app field to a source column.
3. Leave irrelevant fields as **Not mapped**.
4. Select **Save mapping**.

Processing remains disabled until both lists are selected and all required fields are mapped.

### 6.7 Identifier and date handling

- Cells are read as text where possible.
- Member PIN and Badge Number are preserved as text.
- Date values are converted to ISO date format (`YYYY-MM-DD`) in the app's normalized data.
- PINs are not padded or silently changed.
- Eleven-digit Member PINs are flagged for review because a leading zero may have been lost.

### 6.8 Process a new import

After both files are ready:

1. Select **Process**.
2. Monitor the progress panel.
3. Use **Cancel** if the processing must be stopped.
4. Review the completion line:
   - confirmed personnel;
   - unmatched registrations;
   - total enrolled;
   - reconciliation result.

Processing runs in a Web Worker so the interface remains responsive.

### 6.9 Replace existing data

When the dataset already contains imports, processing displays:

- **Cancel**
- **Replace & keep decisions**
- **Replace**

#### Replace & keep decisions

Use this for an updated file in the same dataset. The app attempts to carry forward:

- manual personnel matches;
- rejections;
- dependent links;
- facility overrides;
- recognized existing decisions.

Decisions that cannot be resolved to a new stable record may not carry forward and should be reviewed after import.

#### Replace

Use this to start processed results fresh while retaining the dataset and its configuration. Review all matching and facility results again.

Import replacement is processed as a stored update; the previous result remains available if processing does not complete.

## 7. How matching works

### 7.1 Source-of-truth principle

The Alpha List is the official reference for who belongs to the unit. A YAKAP registration is counted as personnel only after it has a confirmed primary match to an Alpha person.

Member PIN is not a reliable match key and is not used to join records. The application primarily matches normalized name information.

Badge Number is used for:

- stable Alpha identity across re-imports;
- exact search and manual linking;
- duplicate or missing-badge validation;
- identifying a dependent's principal.

Non-uniformed personnel can have no badge and are represented as NUP/no-badge records when configured in the no-badge ranks list.

### 7.2 Name normalization

Before matching, names are normalized by:

- converting to uppercase;
- removing accents;
- converting special letters such as `Ñ` to `N` and `Ǫ` to `Q`;
- removing punctuation;
- collapsing spaces;
- trimming leading/trailing spaces;
- extracting known qualifiers.

Recognized qualifier values include JR, SR, II, III, IV, VI, 2ND, and 3RD. The value `N/A` is treated as no qualifier.

### 7.3 Matching tiers

| Tier | Meaning |
|---|---|
| T0 | Optional exact YAKAP Badge Number match when a badge column was mapped |
| T1 | Exact normalized last/first/middle name and one Alpha candidate |
| T2 | Exact name after removing spaces |
| T3 | Shared exact name with multiple Alpha people; a qualifier can disambiguate, otherwise review is required |
| T4 | Exact name where the Alpha record has a qualifier but YAKAP does not |
| T5 | Qualifier conflict |
| T6 | Same last and first name but different/missing/truncated middle information |
| T7 | Same last and middle name with a sufficiently similar first name |
| T8 | Possible surname/maiden-name rearrangement |
| T9 | Whole-name similarity at or above the configured threshold |

T0–T4 can produce confirmed matches under the engine's conditions. T3 records that remain ambiguous and T5–T9 records require review. A record with no candidate appears as unmatched without a possible-match suggestion.

### 7.4 Duplicates and conflicting records

When multiple YAKAP rows match one Alpha person:

- one is selected as the primary registration;
- a YAKAP Member = Yes row is preferred where available;
- the remaining records are counted as duplicates and are not counted as additional personnel;
- disagreement in Member, facility, or FPE values is flagged as a conflict.

### 7.5 Standardized Yes/No values

Accepted Yes values include:

- `YES`
- `Y`
- `TRUE`
- `1`

Accepted No values include:

- `NO`
- `N`
- `FALSE`
- `0`

Other values, including a blank, become `VERIFY`. A VERIFY value is highlighted and is never silently treated as No.

## 8. Manual review and resolution

Manual actions require:

- a reviewer name of 2–60 characters;
- review of the source records;
- a required verification confirmation for additions;
- an optional note where provided by the dialog.

The last reviewer name is retained as a convenience and can be edited on every action.

### 8.1 Add to Matched from Not Found in PNP Alpha List

1. Open **Not Found in PNP Alpha List**.
2. Select a row with a possible match.
3. Review the suggested Alpha candidate, reason, and score.
4. Select **Add to Matched**.
5. If multiple candidates are shown, select the correct Alpha record.
6. Enter the reviewer name and optional note.
7. Select the verification checkbox.
8. Confirm.

The registration moves to Matched, the Alpha person leaves the Not Found in YAKAP list, and a short Undo toast appears.

If the chosen Alpha record is already matched to a different primary registration, the app blocks the action and displays the conflict.

### 8.2 Link a record manually

If a row has no suggested candidate:

1. Select the registration.
2. Select **Search Alpha List and link**.
3. Select the intended Alpha person.
4. Complete the reviewer and verification fields.

From **Not Found in YAKAP Registration**, use **Link manually**, select an unmatched YAKAP registration, and complete the same confirmation process.

### 8.3 Add from Not Found in YAKAP Registration

1. Open **Not Found in YAKAP Registration**.
2. Select an Alpha record with possible registration information.
3. Select **Add to Matched PNP Personnel**.
4. Compare the records and complete the review.

Adding from either Not Found module produces the same final matched state.

### 8.4 Reject a possible match

Reject a suggestion when the records do not represent the same person.

1. Open the affected record.
2. Select **Reject possible match**.
3. Enter reviewer details.
4. Confirm.

The record remains in its Not Found module but loses the rejected suggestion from the active possible-match list.

### 8.5 Remove a record from Matched

1. Open **Matched PNP Personnel**.
2. Select the matched row.
3. Select **Remove from matched**.
4. Enter the required reviewer information.
5. Confirm.

The YAKAP record returns to Not Found in PNP Alpha List, and the Alpha person returns to Not Found in YAKAP Registration.

### 8.6 Bulk possible-match review

The Bulk review action is limited to unmatched registrations with exactly one possible Alpha candidate.

1. Select **Bulk review** on Not Found in PNP Alpha List.
2. Select the rows to review.
3. Choose:
   - **Add to Matched**, or
   - **Reject possible match**.
4. Enter reviewer details.
5. Confirm that every selected candidate was reviewed.

Bulk decisions require the same reviewer safeguards, but do not provide one all-items Undo action.

## 9. Module guide

### 9.1 Enrollment Summary Report

The Summary page is the main reporting view. It contains:

- report status and last-refresh stamp;
- KPI cards for Enrolled, Enrollment rate, and Variance;
- the A–H prescribed report table;
- a visual breakdown of confirmed personnel;
- disclosures and reconciliation.

The chart distinguishes:

- PNP facilities;
- other facilities;
- facilities for verification;
- not enrolled.

The disclosures include:

- Alpha count versus prescribed strength;
- confirmed matched personnel;
- Member = No and Member = VERIFY counts;
- Class C enrolled records and alternate percentage if included;
- FPE = Yes count;
- unmatched registrations and possible matches;
- dependent records and principal count;
- Alpha personnel with no YAKAP registration;
- excluded duplicates and conflicts;
- reconciliation status.

Use **Print / Save as PDF** for the summary print layout.

### 9.2 Matched PNP Personnel

This module contains confirmed Alpha/YAKAP pairs.

The default table fields include:

- number, rank, and name;
- Badge Number;
- PStatus and Sub Unit;
- Member PIN;
- YAKAP Member;
- YAKAP Facility Name;
- With FPE.

Optional columns include:

- Facility Classification;
- Validation Flag;
- Match Basis;
- Reviewed by;
- Alpha/YAKAP source rows;
- dependent count.

Available row actions include:

- view both source records;
- change facility classification;
- remove the record from Matched.

Manual matches display a manual basis and reviewer details.

### 9.3 Not Found in PNP Alpha List

This module lists YAKAP registration records that do not have a confirmed personnel match and have not been recorded as dependents.

It supports:

- searching;
- filtering by possible/rejected/no-candidate status;
- province, municipality, and Member filters;
- possible-match review;
- manual Alpha linking;
- rejection;
- bulk review;
- Add as Dependent.

Possible-match rows are highlighted and include reason and score information.

Records in this module are excluded from personnel enrollment figures unless they are added to Matched. If they are valid dependents, they should be moved to the Dependents module instead.

### 9.4 Not Found in YAKAP Registration

This module lists Alpha personnel without a confirmed YAKAP match.

It supports filtering by:

- status;
- Sub Unit;
- PStatus;
- Rank.

Highlighted rows may list a possible YAKAP registration. Row actions include:

- Add to Matched PNP Personnel;
- Reject possible match;
- Link manually;
- Add dependent for this principal.

This list is useful for follow-up on who has not registered.

### 9.5 Dependents

Dependents are YAKAP registration records manually linked to an Alpha person. They are disclosed separately and never counted in B–H, Matched personnel, Alpha-not-registered counts, or the Facility Breakdown.

The module shows:

- dependent name, sex, and birthday;
- relationship;
- principal rank/name and badge;
- principal Sub Unit;
- Member PIN;
- YAKAP Member, facility, and FPE;
- reviewer and date added;
- Alpha and YAKAP source rows.

The table supports relationship, member, Sub Unit, and reviewer filters.

#### Add a dependent from the module

1. Select **Add dependent**.
2. Search unmatched YAKAP registrations by:
   - name;
   - Member PIN;
   - barangay.
3. Review the full source registration.
4. Search or choose a principal from the Alpha List.
5. Review the principal's status, YAKAP state, and existing dependent count.
6. Select the relationship.
7. For Other, enter a description.
8. Enter the reviewer name and optional note.
9. Select the verification checkbox.
10. Confirm.

Principal suggestions are assistive shortcuts based on name relationships. They are never automatically selected and are not proof of a family relationship.

A record with an active possible personnel match must be reviewed as a personnel match before it can be recorded as a dependent.

#### Add a dependent from another module

- In **Not Found in PNP Alpha List**, select **Add as Dependent** on the registration.
- In **Not Found in YAKAP Registration**, select **Add dependent** on the principal record.

#### Edit, change principal, or remove

Open a dependent row and use:

- **Edit / change principal** — change relationship details or link the record to another principal;
- **Remove dependent** — return the registration to Not Found in PNP Alpha List.

These operations require a reviewer name. An Undo toast appears briefly after the operation.

### 9.6 Facility Breakdown

The Facility Breakdown contains:

- Class A, B, and C totals;
- facility counts per class;
- a reconciliation strip;
- a searchable, filterable facility table;
- a top-facilities chart.

The table shows:

- Facility Name;
- Classification;
- Confirmed Enrolled;
- Classification Basis;
- Override status.

#### Classification rules

- **Class A — PNP facilities:** names beginning with `CAMP` or `POLICE REGIONAL OFFICE`, or containing PNP/RMDU/regional-medical/National Police keywords.
- **Class B — Other facilities:** other identifiable named facilities.
- **Class C — For Verification:** blank, short, ambiguous, or weakly matching facility names.

Custom exact, starts-with, and contains rules can be added in Settings. Overrides for a specific facility take precedence over automatic rules.

#### Change one facility

1. Open a facility row.
2. Select **Change classification**.
3. Choose Class A, B, or C.
4. Review the live effect on C, D, E, G, and the Class C disclosure.
5. Enter a reason/source.
6. Optionally enter a reference note.
7. Enter reviewer information.
8. Confirm.

Facility classification changes do not change the underlying YAKAP Member value. They only change where an enrolled person contributes to the report.

#### Bulk facility change

1. Select **Bulk change**.
2. Select the facilities.
3. Choose the new class.
4. Enter a reason and reviewer.
5. Confirm.

Review the facility list carefully because every selected facility is affected by the same class change and reason.

Facility details display the recorded override basis and available history entries. The brief Undo toast can reverse a just-completed single-facility change.

### 9.7 Data Validation

Data Validation is a read-only review screen in the current app. It contains:

- reconciliation checks;
- counts by High, Medium, Low, and Info severity;
- a detailed issue table.

The issue table can be searched, sorted, filtered, column-adjusted, and exported. Each issue includes:

- Issue Type;
- Severity;
- Source;
- Source Row;
- Name;
- Details;
- Suggested Action;
- Status.

Common issues include:

- uncertain personnel match;
- duplicate registration;
- conflicting enrollment records;
- duplicate Alpha name or Badge Number;
- missing Badge Number on a rank expected to have one;
- blank NUP/no-badge record;
- blank Sub Unit;
- 11-digit Member PIN;
- non-unique Member PIN;
- ambiguous YAKAP Member or FPE value;
- facility requiring verification;
- facility on a non-member record;
- PStatus mix;
- facility override informational entries.

Use the source, row, and suggested action to locate and correct the issue in the appropriate module or source file. The current Data Validation screen does not provide a status-editing action.

### 9.8 Datasets

Datasets are independent workspaces for different units, monthly snapshots, or test periods.

Each card displays:

- unit and period;
- status;
- C/D, E, F, G, and H KPIs;
- created and updated dates;
- estimated storage size.

Available actions are:

- **Open**
- **Edit**
- **Duplicate**
- **Archive/Unarchive**
- **Backup**
- **Delete**

#### Edit

Edit the unit, date, and prescribed strength. Saving recalculates no source data by itself; use refresh or a re-import when the report inputs need to be rebuilt.

#### Duplicate

Duplicate a dataset to start a new period while retaining prior data and decisions. Update the date before processing the new files.

#### Archive

Archive is an organizational status. It does not delete the dataset or its data.

#### Compare

Select two different datasets for the same unit to compare C, D, E, F, G, H and their numeric/percentage-point changes.

#### Delete

To delete a dataset:

1. Select **Delete**.
2. Enter the unit name exactly.
3. Confirm.

The only remaining dataset cannot be deleted from the card. Create another dataset first, or use **Delete all data** in Settings if the entire workspace must be cleared.

### 9.9 Settings

Settings is divided into:

- Active dataset details;
- General app choices;
- Matching and validation;
- Facility classification rules;
- Data management.

#### Dataset details

Edit:

- unit name;
- period date;
- prescribed strength.

These belong to the active dataset.

#### General app choices

- **Default reviewer name** — convenience prefill used in future decision dialogs.
- **Theme** — Light, Dark, or Auto.
- **Refresh report automatically after each change** — default is on.

The reviewer default and theme are app-wide. The auto-refresh choice is also shared app-wide.

#### Matching and validation

- **First name threshold** — controls T7 fuzzy matching.
- **Whole name threshold** — controls T9 fuzzy matching.
- **No-badge ranks** — one rank per line; default is NUP.
- **Dependent relationships** — one selectable relationship per line.

The matching thresholds apply to future matching/processing. Existing automatic matches are not reclassified merely by changing a threshold; re-import/process again when changed matching behavior is required.

#### Facility rules

Enter one rule per line in this format:

`type|pattern|class|state`

Example format:

`contains|RMDU|A|on`

Allowed values:

- type: `exact`, `startsWith`, `contains`
- class: `A`, `B`, `C`
- state: `on`, `off`

Custom rules are processed by type priority and can be disabled without deleting the line. Save settings after editing.

Facility overrides remain specific manual decisions and are applied over rule-based classifications.

## 10. Refresh modes and report validity

### 10.1 Auto-refresh

Auto-refresh is on by default. Supported report-changing operations recalculate a fresh snapshot immediately:

- imports;
- manual match additions;
- match removals or rejections;
- dependent actions;
- facility classification actions;
- applicable saved settings;
- full validation refresh.

The top bar status moves through Updating/Valid/Check failed states as appropriate.

### 10.2 Manual/staged mode

Turn off **Refresh report automatically after each change** when report changes should be accumulated.

In this mode:

- the action itself is saved;
- the report snapshot remains at the last refreshed version;
- a **Report out of date** banner shows the pending change count;
- aggregate figures do not yet include pending changes;
- exports remain blocked.

Select **Refresh** or **Review & refresh** to inspect and apply the pending changes. The review dialog shows the projected C, D, and E values and lists pending change types. Select **Apply & refresh** to create a new snapshot.

Switching Auto-refresh back on applies accumulated pending changes before the interface becomes current.

### 10.3 Full refresh

Refresh can be used even when there are no pending changes. It reruns report-state calculations, facility classification, and reconciliation against the stored records and writes a new snapshot version.

### 10.4 Validity and reconciliation

The app checks:

1. every YAKAP row is accounted for as a confirmed primary match, duplicate, dependent, or unmatched registration;
2. every Alpha row is accounted for as a confirmed match or an Alpha person without a registration;
3. facility totals equal enrolled Class A + B + Class C;
4. prescribed strength is retained as a report input;
5. no pending changes remain.

Exports are available only when:

- a snapshot exists;
- reconciliation passed;
- no pending changes remain.

If any condition fails, use Data Validation and the status messages to identify the problem.

## 11. Exporting reports and backups

### 11.1 Export bar

An export bar appears at the top of report modules. It provides:

- **Export CSV**
- **Export full workbook**

The CSV reflects the current module. The full workbook includes every report module.

Exports are disabled when the current report is invalid or pending.

### 11.2 CSV output

CSV files:

- use UTF-8 with a byte-order mark for Excel compatibility;
- contain the selected module's records;
- preserve Badge Number and Member PIN as text-formatted report values;
- may be opened in Excel or another approved spreadsheet application.

CSV export file contents are generated entirely in the browser.

### 11.3 Excel workbook

The full workbook contains seven worksheets:

1. Enrollment Summary Report
2. Matched PNP Personnel
3. Not Found in PNP Alpha List
4. Not Found in YAKAP Registration
5. Facility Breakdown
6. Data Validation
7. Dependents

The workbook includes:

- frozen headers;
- filters;
- text-preserved identifiers;
- possible-match highlights;
- manual match and reviewer fields;
- live summary formulas for C–H;
- the last-refresh timestamp.

The file name uses the dataset unit and reporting date.

### 11.4 Print and PDF

The Summary page's **Print / Save as PDF** action opens the browser print dialog. The print layout focuses on the summary and includes the last-refreshed information.

### 11.5 JSON backup

Use a JSON backup to preserve a dataset outside browser storage.

Create a backup from:

- the dataset card's **Backup** action; or
- **Settings → Data management → Export backup (.json)**.

A backup contains:

- dataset details;
- imports and processed records;
- rules and settings;
- matches, dependents, and candidates;
- validation issues;
- overrides, snapshots, pending changes, and history.

Backups contain personnel data and must be protected accordingly.

### 11.6 Restore a backup

1. Open **Settings**.
2. Select **Import backup**.
3. Choose the JSON backup file.
4. Wait for restoration.
5. Review the restored dataset in Datasets.

If the backup's dataset identifier already exists, restoration creates a separate dataset identifier. Restored datasets are unarchived.

## 12. Offline use and app updates

### 12.1 Hosted/PWA use

When served over HTTPS, the app can register a service worker and cache the application shell. This enables:

- offline reuse after an initial load;
- local report work without data transmission;
- an update notice when a new version becomes available.

The data remains in IndexedDB and does not travel in update/network requests.

### 12.2 Applying an update

When **Update available** appears:

1. Finish and close any open import, dialog, or active editing step.
2. Select **Update now**.
3. Wait for the app to activate the new version and reload.

The update may be blocked while an active import progress panel or dialog remains open. If activation takes too long, the prompt changes to **Retry update**.

### 12.3 Offline file copy

The built single-file app can be opened directly, but:

- service-worker updates are not available under `file://`;
- storage belongs to that browser and file location;
- it is not shared with the hosted app;
- backups are required to move a dataset.

## 13. Troubleshooting

### 13.1 Process button is disabled

Check that:

1. Both Alpha and YAKAP files are selected.
2. Every required field is mapped.
3. Unit, period, and prescribed strength are valid.

Open **Review mapping** for either file to resolve missing mappings.

### 13.2 "Workbook parser is unavailable"

The running build is incomplete or stale. Reload from the normal hosted/release build. If using a local build, rebuild the app before reopening it.

### 13.3 "The workbook has no worksheets" or "The first worksheet is empty"

- Confirm that the chosen file contains a populated first worksheet.
- Move the intended data to the first worksheet or save the correct sheet as a separate supported file.
- Re-select the corrected file.

### 13.4 Required fields keep appearing as unmapped

Open **Review mapping**, select the correct source column manually, and save. Header detection accepts case and spacing differences but does not compensate for a renamed field that has no recognizable equivalent.

### 13.5 Imported names do not match

Review:

- spelling and name-field placement;
- qualifiers stored at the end of names or in a qualifier column;
- initials versus full middle names;
- duplicate Alpha names;
- whether the match should be confirmed manually.

Use Not Found and its comparison dialog rather than editing normalized records in the app.

### 13.6 YAKAP Member or FPE shows VERIFY

The source value was not recognized as Yes or No. Correct the source file where appropriate and re-import, or treat the record as requiring manual verification. The app does not assume an unrecognized value means No.

### 13.7 Badge or PIN validation appears

- **Duplicate Badge Number** — investigate duplicate Alpha source rows.
- **Blank Badge Number** — check whether the rank belongs in the configured no-badge ranks list or needs a source correction.
- **11-digit PIN** — inspect whether a leading zero was removed.
- **Non-unique PIN** — treat as information; the PIN was not used as a match key.

### 13.8 A facility is in the wrong class

Check the facility name, automatic rule basis, and override history. Use Facility Breakdown to move it between A, B, and C. For recurring rule problems, edit the per-dataset facility rules in Settings and refresh/process as required.

### 13.9 Figures do not include a recent action

Check the top status:

- If Auto-refresh is Off, pending changes are staged. Select **Refresh** and apply them.
- If status is Updating, wait for completion.
- If status is Check failed, open Data Validation.
- Confirm that the active dataset is the intended dataset.

### 13.10 Export buttons are disabled

Exports require:

- at least one refreshed snapshot;
- passed reconciliation;
- zero pending changes.

Resolve the status strip or apply pending changes, then return to the module.

### 13.11 The app says report reconciliation failed

Open Data Validation and inspect all failed checks. Also verify:

- the correct files were imported;
- processing completed;
- no browser operation was interrupted;
- the selected dataset is not holding pending actions.

Use Refresh for a full stored-data validation after inspecting the issue.

### 13.12 Data disappeared after changing browser or address

This does not necessarily mean the dataset was deleted. Storage is browser/address-specific.

1. Return to the original browser profile and exact site address.
2. If using a `file://` copy, reopen the exact file from the same location.
3. Restore the latest JSON backup into the intended browser.
4. Avoid deleting site data before the backup is verified.

### 13.13 Storage could not be opened

- Exit private/incognito mode and retry in a standard trusted browser session.
- Confirm that the browser permits site storage.
- Check available disk/storage space.
- Do not clear existing site storage unless a usable backup exists.
- Reload the page after changing storage permissions.

### 13.14 PWA update is unavailable

The app still works, but automatic update support could not be registered. Confirm:

- the site is loaded over HTTPS;
- service workers are permitted;
- the deployed site includes its service worker and manifest.

Use a supported current browser and reload from the official hosted address.

### 13.15 Update now does not proceed

Close open dialogs and finish or cancel active import processing. Then select **Retry update** or **Update now** again.

### 13.16 Dataset cannot be deleted

The last dataset is protected from deletion in Datasets. Create another dataset first, or use the typed **Delete all data** confirmation in Settings if every dataset should be removed.

### 13.17 Backup will not import

Check that:

- the file is an unmodified JSON backup from this app;
- it contains supported schema version 1;
- unit and period information are present;
- the file was not converted by a spreadsheet program.

Use **Export backup (.json)** from a working dataset to create a new valid backup.

## 14. Deleting and recovering data

### 14.1 Delete one dataset

Use Datasets → **Delete**, then type the unit name. This permanently removes:

- that dataset's imports;
- matches and dependents;
- decisions and overrides;
- snapshots, issues, and audit history;
- dataset-specific settings.

### 14.2 Delete all data

Use Settings → **Delete all data**.

1. Select the action.
2. Read the irreversible warning.
3. Type `DELETE` exactly.
4. Confirm.

This clears every dataset, report, setting, decision, and backup held by the app in the current browser. Backups exported as files are separate and are not deleted from the operating system.

### 14.3 Recommended recovery procedure

1. Confirm that no other action is currently processing.
2. Export or preserve the latest JSON backup.
3. Perform the required browser/data maintenance.
4. Reopen the normal app address.
5. Restore the JSON backup.
6. Open Summary and confirm the dataset, period, status, and refresh time.
7. Open Data Validation and check reconciliation.
8. Export a fresh report only after the restored snapshot is valid.

## 15. Operational checklists

### 15.1 Before starting a report

- [ ] Use a trusted device.
- [ ] Select the correct dataset/unit/period.
- [ ] Confirm prescribed strength.
- [ ] Confirm the correct first worksheet is populated.
- [ ] Preserve a backup of the prior period.

### 15.2 After import

- [ ] Reconciliation passed.
- [ ] Required fields mapped correctly.
- [ ] Row counts are plausible.
- [ ] Possible matches reviewed.
- [ ] VERIFY values investigated.
- [ ] Duplicate and conflict issues reviewed.
- [ ] Facilities checked, especially Class C.
- [ ] Dependents reviewed and linked.

### 15.3 Before export

- [ ] Report status is Valid.
- [ ] No pending changes remain.
- [ ] C + D equals E.
- [ ] Class C is disclosed and understood.
- [ ] Alpha-versus-prescribed discrepancy is reviewed.
- [ ] Unit, date, and last-refresh stamp are correct.
- [ ] Workbook or CSV is stored securely.
- [ ] A JSON backup is created.

### 15.4 Before deleting or moving browsers

- [ ] Export JSON backup.
- [ ] Confirm the backup can be selected and restored into a safe test location.
- [ ] Record the source browser profile and site address.
- [ ] Do not clear site data until the backup is verified.

## 16. Quick glossary

| Term | Meaning |
|---|---|
| Alpha List | Official PNP reference list of personnel |
| YAKAP Registration List | Registration/enrollment source records |
| Confirmed match | One primary Alpha/YAKAP personnel pair |
| Possible match | A candidate requiring reviewer verification |
| Rejected match | A candidate explicitly rejected by a reviewer |
| Duplicate registration | Additional YAKAP row for an already-counted Alpha person |
| Dependent | A YAKAP record linked to an Alpha principal, never counted as personnel |
| Principal | The Alpha personnel member to whom a dependent is linked |
| Class A | PNP/PRO-classified facility |
| Class B | Other named institution/hospital |
| Class C | Facility awaiting verification |
| Override | A manual classification that takes precedence over automatic rules |
| Snapshot | A stored, consistently refreshed version of the report figures |
| Pending change | A saved decision not yet applied to the snapshot in manual refresh mode |
| Reconciliation | Integrity checks proving all imported rows and totals are accounted for |
| NUP | No-badge rank as configured in Settings; `NUP` is the default |
| FPE | A YAKAP field disclosed separately; it does not determine enrollment |
