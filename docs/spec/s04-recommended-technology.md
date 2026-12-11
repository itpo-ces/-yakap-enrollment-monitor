## 4. Recommended technology

**Delivery model (decided): a standalone app delivered as ONE self-contained `index.html`, developed in and hosted from a GitHub repository (GitHub Pages, HTTPS) and installable as a PWA.** No framework, no backend. Everything (HTML, CSS, JavaScript, icons, libraries) is inlined in that one file; the tiny `manifest.webmanifest` and `sw.js` are deployed beside it so the app can be installed and updated (Section 4.1). A tagged-release copy of the single `index.html` still runs by double-click (`file://`) as an offline fallback.

| Concern | Choice | Reason |
|---|---|---|
| App code | **Vanilla JavaScript (ES2020+) with small native Web Components / template helpers; no React/Vue** | A single HTML file is required; keeps the file small and dependency-free. A light internal store + render helpers handle state and routing. |
| Styling | Hand-written modern CSS: CSS custom properties (tokens), CSS Grid/Flex, container queries, `prefers-color-scheme`, `dvh` units | Modern app look and mobile-first responsiveness without a CSS framework. |
| Icons / fonts | Inline SVG icon set; system UI font stack (no external fonts) | Works offline; no network requests. |
| Routing | Hash routes (`#/summary`, `#/matched`, …) | Works from `file://` and any static host. |
| Excel read | SheetJS (`xlsx`) **inlined**, run inside a Web Worker created from a Blob URL | Parse 14k+ rows without freezing the UI; works in a single file. |
| Excel write | ExcelJS (inlined) or SheetJS write build, whichever supports formulas + styles + text-format cells; lazy-initialized only when exporting | Needed for live formulas, frozen panes, highlights. |
| Storage | **IndexedDB** (thin native wrapper, no library) for datasets; `localStorage` only for tiny settings (theme, last dataset, reviewer name) | Handles tens of thousands of rows per dataset. |
| Matching | Plain JS in a Web Worker (Blob URL); own Levenshtein / token-sort implementation | Keeps UI responsive. |
| Table | Custom virtualized table (row windowing) + card list on mobile | Smooth scrolling with 10k+ rows on mobile. |
| Offline / PWA | Works fully offline once opened (all code inline). Installability (home-screen/desktop icon) comes from `manifest.webmanifest` + `sw.js`, **deployed with every GitHub Pages release** beside `index.html`; the app still runs as a plain page without them (e.g. the `file://` fallback). Icons are inlined as data URIs. | A service worker and manifest cannot be embedded in the HTML file itself, so they are separate small files; the app never depends on them to work. |
| Tests | Node-based unit tests for the pure core (normalizer/matcher/classifier) with the reference dataset; Playwright e2e against the single file | See Section 12. |

**Build/delivery note:** source is developed as small modules for maintainability, then a simple script (no framework) **bundles them into the single `index.html`**; the bundle script is part of the repo. File-size budget: ≤ 3 MB (libraries dominate).

**Browser caveat:** IndexedDB is per origin. The supported way to run the app is the **GitHub Pages address (HTTPS) or the installed PWA**. If the same `index.html` is opened from `file://` (release-asset fallback, USB), some browsers (notably Safari) restrict or isolate storage and the data is tied to that file path; the app then shows a one-time notice recommending the web address or installed app, plus a backup prompt. **Data is never shared between origins** (a `file://` copy and the Pages copy are separate); use Export/Import backup (6.9) to move data.

Performance targets: parse + match both files (≈10k and ≈14k rows) in **< 15 s** on a mid-range laptop and **< 40 s** on a mid-range phone; UI interactions < 100 ms.

### 4.1 GitHub repository, hosting and releases (decided)
- **Repository:** source modules, bundle script, tests, `specs.md` and the CI workflow. Use a **private** repository if the GitHub plan allows Pages on private repositories; on GitHub Free, Pages requires a **public** repository, which is acceptable only because the repo holds no data (section 12.1 contains aggregate PRO 11 figures only, no names; remove them from the public copy if you prefer). **Never commit data:** `.gitignore` blocks `*.xlsx`, `*.xls`, `*.csv` and backup `*.json`, and a CI step fails the build if any such file is tracked. Test fixtures are synthetic only.
- **Hosting:** GitHub Pages serves `dist/` (`index.html`, `manifest.webmanifest`, `sw.js`, icons) over HTTPS, deployed by a GitHub Actions workflow: lint → unit tests → bundle → e2e → deploy. All asset URLs and the service-worker scope are **relative**, so the app works under the `/<repo>/` sub-path or a custom domain.
- **Origin isolation (security) — decided: hosted on the owner's personal GitHub account:** the app is served from `https://<username>.github.io/<repo>/`. Browser storage is shared by every page on `<username>.github.io`, so **any other GitHub Pages site on this account could read this app's IndexedDB data**. Rule: publish **no other Pages site, and no other JavaScript the owner does not fully control, under this account** while the app holds real data. If that ever becomes necessary, move the app to a separate free GitHub account/organization or a custom domain used only for it, and move the datasets with Export/Import backup (6.9).
- **Pages visibility:** depending on the GitHub plan, a Pages site can be publicly reachable even when the repository is private. That is acceptable because the deployed files contain no data, but the app's URL should be treated as public.
- **Updates:** versioned service-worker cache; a new deployment shows an "Update available — reload" banner, applied only when the user agrees and no import or dialog is running. Schema migrations run when the database opens and are preceded by an offer to export a backup. The version number is shown in About.
- **Releases:** each tagged release attaches the single `index.html` plus a SHA-256 checksum, for offline or `file://` use.
- **Supply chain:** `main` is branch-protected (reviewed merges, 2FA for maintainers) because anyone who can change the code can change what handles personnel data; libraries (SheetJS, ExcelJS) are vendored at pinned versions with recorded checksums; **no runtime CDN requests**.

---
