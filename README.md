# YAKAP Enrollment Monitor

Offline-first enrollment monitoring for synthetic or locally supplied PNP Alpha and YAKAP registration files. Personnel data stays in IndexedDB in the browser; the application does not send it to a server.

## Local development

1. Run `npm ci`.
2. Run `npm test` for unit tests.
3. Run `npm run build`.
4. Run `npm run test:e2e` for the synthetic-data browser suite.
5. Open `dist/index.html` directly, or serve `dist/` over HTTPS for PWA features.

Real spreadsheets belong only in `local-data/` and must never be committed, attached to issues, or used in fixtures. `npm run test:ref` runs the privacy-safe aggregate reference check when the fixed local files are present.

## GitHub Pages deployment

Push to `main`; `.github/workflows/pages.yml` runs the data guard, unit tests, production build, Playwright E2E suite, and deploys `dist/`. Configure the repository's Pages source as **GitHub Actions**.

All built asset URLs are relative. The Pages URL must use HTTPS for installation, service-worker caching, and offline updates. Because GitHub Pages sites on one account share an origin, do not publish any other site or unreviewed JavaScript on that origin while this app contains personnel data.

## Release artifact

The build emits the self-contained `dist/index.html`, plus `dist/manifest.webmanifest` and `dist/sw.js`. For a release, attach `index.html` with a SHA-256 checksum for offline use. A rebuilt service worker receives a content-derived cache version, so updates are isolated and old caches are removed after activation.

## Privacy and recovery

- Use a trusted device and acknowledge the first-run confidentiality notice.
- Create JSON backups before clearing browser data or changing browsers.
- Delete individual datasets from Datasets; **Delete all data** in Settings clears the complete workspace.
- A `file://` copy stores data against that browser and file location, independently of the hosted app.
