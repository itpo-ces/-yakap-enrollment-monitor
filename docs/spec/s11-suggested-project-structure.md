## 11. Suggested project structure

```
/.github/workflows  CI: lint, unit tests, bundle, e2e, deploy to GitHub Pages; fails if data files are tracked
.gitignore             blocks *.xlsx, *.xls, *.csv, backup *.json (no data in the repo)
/src
  /app            shell, hash router, theme, dataset switcher
  /modules        datasets, import, summary, matched, not-in-alpha, not-in-yakap, dependents, facilities, validation, settings
  /core
    parser/       xlsx/csv parsing, column mapping
    normalizer/   name + qualifier normalization
    matcher/      tiers T1–T9, duplicate/conflict handling
    classifier/   facility rules + overrides
    reports/      summary calculations, reconciliation, snapshots, auto-refresh
    exporter/     xlsx + csv
  /storage        IndexedDB wrapper, migrations, backup/restore
  /workers        parse + match worker sources (inlined as Blob workers)
  /ui             design tokens (CSS), components, icons (inline SVG)
  /vendor         SheetJS / ExcelJS (inlined at build)
  /tests          unit + e2e + fixtures
/build            bundle script -> dist/index.html (+ manifest.webmanifest, sw.js, icons) deployed by GitHub Pages
```

---
