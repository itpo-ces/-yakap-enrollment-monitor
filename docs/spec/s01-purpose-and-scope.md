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
