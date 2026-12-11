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
