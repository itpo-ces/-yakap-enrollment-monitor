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
