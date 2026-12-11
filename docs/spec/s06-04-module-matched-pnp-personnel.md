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
