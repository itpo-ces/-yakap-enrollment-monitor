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
