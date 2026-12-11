### 6.10 Export
- **Full report `.xlsx`** with the same six worksheets and names as the original deliverable, **plus a seventh `Dependents` sheet** (columns per 6.12.4); Summary uses **live Excel formulas** referencing the other sheets (COUNTIFS etc.); identifiers stored as text; frozen headers; filters; yellow highlight on possible-match rows; manual matches flagged.
- Per-module **CSV** export (UTF-8 with BOM for Excel).
- Exports reflect the **last refreshed snapshot** (including manual decisions applied at that refresh) and are blocked while the report is not Valid (reconciliation failed, or changes pending in manual mode; 6.7.2). The workbook's Summary sheet states "Last refreshed: <timestamp>". File name pattern: `YAKAP_Enrollment_Report_<Unit>_<YYYY-MM-DD>.xlsx`.
- Export is generated entirely in the browser. The workbook includes a "Reviewed by" column (reviewer name and note) for manual matches.
