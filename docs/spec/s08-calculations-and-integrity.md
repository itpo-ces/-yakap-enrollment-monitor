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
