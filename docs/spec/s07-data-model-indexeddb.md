## 7. Data model (IndexedDB)

Database `yem-db`, versioned with migrations. **Every dataset-scoped store carries a `datasetId` (compound keys `[datasetId, id]`, indexed) so datasets are fully isolated and can be exported or deleted independently.**

| Store | Key | Main fields |
|---|---|---|
| `datasets` | `datasetId` | `name`, `unit`, `periodDate` (ISO date from the date picker; month label derived), `prescribedStrength`, `createdAt`, `updatedAt`, `archived`, `lastSnapshotVersion`, `kpi` (cached E, F, G for the list) |
| `appSettings` | key | `theme`, `reviewerName` (last used), `autoRefresh` (default true), `lastDatasetId` |
| `imports` | `id` | `kind` (alpha/yakap), `fileName`, `size`, `hash`, `rows`, `importedAt`, `columnMap` |
| `alpha` | `id` (`a:<row>`) | original fields (`rank, lastName, firstName, middleName, qualifier, badge, pstatus, subUnit`), normalized keys (`nLast, nFirst, nMiddle, nQual, key, ckey`), `srcRow` |
| `yakap` | `id` (`y:<row>`) | all 14 original fields as text (`memberPin, firstName, …, withFpe`), normalized name keys, standardized `memberStd`, `fpeStd`, `facilityNorm`, `srcRow` |
| `matches` | `yakapId` | `alphaId`, `basis` (`auto`/`manual`), `tier`, `reason`, `score`, `isPrimary`, `flags[]`, `note`, **`reviewer`** (required when `basis=manual`), `decidedAt` |
| `dependents` | `yakapId` | `principalAlphaId`, `relationship` (spouse/child/parent/sibling/other), `relationshipOther`, **`reviewer`** (required), `note`, `createdAt`, `updatedAt` |
| `candidates` | `yakapId` + `alphaId` | `kind` (`personnel`/`principal`), `reason`, `score`, `status` (`open`/`rejected`/`accepted`) |
| `facilityRules` | `id` | `type` (startsWith/contains/exact), `pattern`, `class`, `enabled`, `isDefault` |
| `facilityOverrides` | `facilityNorm` | `class` (A/B/C), `autoClass` (original rule-based class), `reason`, `reference`, `changedAt`, `history[]` (previous class, new class, reason, timestamp, records affected) |
| `snapshots` | `version` | `refreshedAt`, computed figures (B–H, disclosures, per-facility counts, reconciliation results), `rulesHash`, `inputsHash`; last N (default 10) kept for "Undo last refresh" |
| `pendingChanges` | auto id | `type` (facility-class / rule / manual-match / remove-match), `ref`, `from`, `to`, `note`, `createdAt`; drives the "Report out of date" state, cleared on Refresh. `facilityOverrides` also carries `pending` and `appliedInSnapshot`. |
| `issues` | `issueKey` | `type`, `severity`, `source`, `srcRow`, `details`, `status`, `note` |
| `auditLog` | auto id | `ts`, `action` (import, auto-match, manual-add, remove-match, dependent-add, dependent-edit, dependent-remove, reject, override, refresh, delete-all…), `ids`, `reviewer`, `note` |
| `settings` | `datasetId` + key | per-dataset: `thresholds`, facility rule options, `noBadgeRanks` (default `["NUP"]`), `relationships`, … (unit name and strength live in `datasets`) |

Rules:
- Original uploaded values are stored **unchanged**; normalized/standardized values are separate fields.
- A YAKAP record can be in at most one `matches` row as primary; an Alpha record can be in at most one primary match (duplicates are `isPrimary=false`). A YAKAP record cannot be in both `matches` and `dependents`; a dependent has exactly one principal and a principal may have many dependents. `alpha.badge` is indexed but **not** a unique index (duplicates must be importable so Data Validation can flag them).
- Module record lists are live **derived queries** from `alpha`, `yakap`, `matches`, `candidates`, rules/overrides. The **aggregated report figures** (Summary, Facility Breakdown totals, Data Validation counts) are produced by the **Refresh** pipeline from a single consistent state and stored as a `snapshot`, so a report is either fully valid or visibly out of date — never a mix.
- Persist request (`navigator.storage.persist()`) at first import to reduce eviction risk; show a storage-usage meter and a notice that clearing site data deletes the app's data (recommend backup export).

### 7.5 Re-import behavior
- Records are re-identified by a **stable key**: Alpha records by **Badge Number when present** (unique 1:1), otherwise (NUPs) by normalized name key + qualifier; YAKAP records by normalized name key + qualifier, plus MEMBER_PIN + birthday when available.
- "Replace and keep decisions": manual matches, **dependent links**, rejections, overrides and dismissed issues are re-applied where the keys still resolve; otherwise they are listed in a "Decisions not carried over" report.
- "Replace and start fresh": clears derived state, keeps settings.

---
