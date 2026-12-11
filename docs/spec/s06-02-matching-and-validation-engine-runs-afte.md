### 6.2 Matching and validation engine (runs after Process)
Alpha List = official reference. Name key normalization applies to both lists:

**Normalization:** uppercase; strip diacritics (Ñ→N); map special characters (e.g. `Ǫ`→`Q`); remove punctuation; collapse spaces; trim. Extract name qualifiers (JR, SR, II, III, IV, VI, 2ND, 3RD) found at the end of last/first/middle names in either list. Treat `N/A` qualifier as empty.

**Why name-based:** the sample data shows `MEMBER_PIN` is not a reliable unique key (e.g. one value repeated 2,042 times) and YAKAP has no badge number. The engine must therefore never use MEMBER_PIN as a match key. (An optional, dormant ID tier T0 exists for a future YAKAP file that carries a badge number; see below.)

**Identifiers and badge numbers (decided):**
- **YAKAP has no reliable unique ID** (owner expectation, and the sample confirms `MEMBER_PIN` is unusable). Matching stays name-based; `MEMBER_PIN` is never a key.
- In the **PNP Alpha List, `Badge Number` is unique 1:1 for uniformed personnel. NUPs (Non-Uniformed Personnel, Rank = `NUP`) have no badge number.** In the PRO 11 sample: 10,206 rows, 0 duplicate badges, 535 blank badges (534 NUPs + 1 non-NUP record with a missing badge).
- Badge Number is therefore **not used to match against YAKAP**. It is used for: (a) the Alpha record's **stable identity** across re-imports (7.5); (b) exact **search and manual linking** (6.5, 6.12); (c) **uniqueness validation** (below); (d) identifying the **principal** of a dependent (6.12). NUPs are identified by Alpha row and normalized name key, and are displayed as "NUP (no badge)".
- **Validation:** duplicate non-blank Badge Number → **High** issue; blank Badge Number on a rank not in the *no-badge ranks* list (Settings, default `NUP`) → **Medium** issue; blank on a NUP → expected, counted as Info only.
- **Tier T0 (dormant):** if the user maps an optional YAKAP column to "Badge Number" in the mapping dialog, an exact badge match against the Alpha List is evaluated before T1 (**Confirmed**, unless the names differ strongly, then **Uncertain**). The UI shows nothing about T0 unless that column is mapped.

**Tiers (evaluated in order for each registration record):**

| Tier | Rule | Result |
|---|---|---|
| T0 (dormant) | Optional YAKAP badge column mapped and equal to an Alpha Badge Number | **Confirmed** (strong name mismatch → **Uncertain**) |
| T1 | Normalized `Last / First / Middle` equal, exactly one Alpha candidate | **Confirmed** |
| T2 | Equal after removing all spaces (e.g. `DE LA CRUZ` vs `DELACRUZ`) | **Confirmed** |
| T3 | Equal name, several Alpha records share that name → try qualifier to disambiguate; if still >1 | **Uncertain** ("multiple Alpha records share this name") |
| T4 | Equal name; Alpha has a qualifier but YAKAP has none | **Confirmed**, with info flag "qualifier on Alpha only (YAKAP has no qualifier field)" |
| T5 | Equal name; YAKAP has a qualifier but Alpha has none or a different one | **Uncertain** (qualifier conflict) |
| T6 | Same last + first, middle name missing/initial/truncated/different | **Uncertain** |
| T7 | Same last + middle, first name similar (typo/truncation, ratio ≥ 85) | **Uncertain** |
| T8 | Same first name and YAKAP middle = Alpha last (or last = middle) → possible married/maiden-name change | **Uncertain** |
| T9 | Whole-name token-sort similarity ≥ 85 | **Uncertain** |
| — | None of the above | **Not found in PNP Alpha List** |

- Thresholds (85, etc.) are constants exposed in Settings → Advanced, with defaults above.
- An uncertain record stores: candidate Alpha record(s), reason code, similarity score. Candidate search is restricted to Alpha records not already confirmed, but if none exist the engine may also report "possible duplicate of an already-matched person".
- **Duplicates:** if several YAKAP rows map to the same Alpha record, keep **one primary** (prefer `YAKAP_MEMBER = Yes`, else first row), count the person once, list the others as "Duplicate registration (not counted)". If the duplicates disagree on Member/Facility/FPE, raise **Conflicting enrollment records** (High severity).
- **Standardization:** `YAKAP_MEMBER` and `WITH_FPE` → `Yes` / `No` (accept YES/Y/TRUE/1 and NO/N/FALSE/0). Anything else (including blank) → `VERIFY` (highlighted); never assumed `No`.
- **Facility on a non-member** or **Member = Yes with blank facility** → flagged.
