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
