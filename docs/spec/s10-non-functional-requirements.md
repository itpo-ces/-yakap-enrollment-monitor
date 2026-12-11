## 10. Non-functional requirements

| Area | Requirement |
|---|---|
| **Privacy/security** | No data in network requests; CSP meta tag suited to a single-file app (`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; worker-src 'self' blob:; manifest-src 'self'; connect-src 'none'`), which also blocks any outbound request (GitHub Pages cannot send custom HTTP headers, so the policy is delivered by `<meta>`; `'self'` is needed only so the service worker and manifest can load, see 4.1); no third-party scripts, fonts, or analytics; no logging of personal data to console; file contents never placed in URLs. |
| **Data protection notice** | Visible first-run notice about handling personnel/PhilHealth data confidentially and that data lives only in this browser/device; recommend using a trusted device and clearing data when done. **No app lock in v1 (owner decision)**; the notice and "Delete all data" / per-dataset delete are the safeguards. |
| **Performance** | See Section 4; virtualized lists; matching in Web Worker; chunked IndexedDB writes. |
| **Reliability** | Import is atomic (all-or-nothing); crash/refresh during processing leaves the previous dataset intact; manual decisions saved immediately. |
| **Offline** | Fully functional offline because all code is inside the single HTML file; installable as a PWA from the GitHub Pages deployment, which ships the manifest and service worker (4.1). |
| **Browser support** | Latest 2 versions of Chrome, Edge, Firefox, Safari (incl. iOS Safari 16+); graceful message if IndexedDB is unavailable (private mode). |
| **Localization** | English UI; Philippine date format `DD MMM YYYY` displayed, ISO in exports. |
| **Maintainability** | Source split into small plain-JS (JSDoc-typed) modules: `parser`, `normalizer`, `matcher`, `dependents`, `classifier`, `reports`, `exporter`, `storage`, `ui`, bundled into one `index.html` by a build script; pure functions for matching/classification so they are unit-testable. |
| **Modern look & feel** | App-like experience in a single file: smooth route/sheet transitions (respecting reduced motion), skeleton loaders, bottom sheets, toasts, sticky headers, subtle elevation, rounded cards, consistent iconography, and installable app chrome (standalone display mode, theme-color matching the active theme). |

---
