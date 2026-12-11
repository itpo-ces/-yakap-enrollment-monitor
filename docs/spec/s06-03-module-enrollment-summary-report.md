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
