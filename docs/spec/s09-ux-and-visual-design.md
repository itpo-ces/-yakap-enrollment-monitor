## 9. UX and visual design

### 9.1 Design principles
Clear, calm, data-dense but legible; mobile-first (design 360 px first, then scale up); one primary action per screen; destructive actions require confirmation and offer undo; empty states always explain the next step.

### 9.2 Color system — teal-green palette (CSS variables; tokens, not hard-coded colors)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F4FAF9` | `#0B1514` | App background |
| `--surface` | `#FFFFFF` | `#122120` | Cards, panels |
| `--surface-2` | `#E6F4F1` | `#1A2E2C` | Table header, hover |
| `--border` | `#CFE5E1` | `#264442` | Dividers |
| `--text` | `#0F2422` | `#E3F3F0` | Primary text |
| `--text-muted` | `#4C6A66` | `#93B3AE` | Secondary text |
| `--primary` | `#0F8B7F` | `#2CC4B2` | Buttons, links, active nav |
| `--primary-strong` | `#0B6B62` | `#5FD9CA` | Hover/pressed |
| `--on-primary` | `#FFFFFF` | `#06201D` | Text on primary |
| `--accent` | `#14B8A6` | `#2DD4BF` | Highlights, charts |
| `--success` | `#1E8E5A` | `#4CC38A` | ✓ states |
| `--warning-bg` (possible match, yellow) | `#FFF4C2` | `#4A3F10` | Yellow highlight rows |
| `--warning` | `#B7791F` | `#E8B94A` | Warning text/icons |
| `--danger` | `#C0392B` | `#F07167` | Errors, destructive |

Requirements: WCAG 2.1 **AA** contrast (verify all pairs); status is never conveyed by color alone (icons + text labels); the yellow highlight is the same semantic in both themes.

### 9.3 Theme behavior
Three options: **Light, Dark, Auto** (follows `prefers-color-scheme`, updates live). Choice stored in `localStorage`; an inline script sets the theme class before first paint (no flash). Charts, tables and dialogs all consume tokens.

### 9.4 Typography and spacing
System UI font stack (or Inter, self-hosted); base 16 px; tabular numerals for figures; 4-px spacing scale; 8/12/16 px radii; touch targets ≥ 44 × 44 px.

### 9.5 Components
App shell (drawer/rail/side panel), KPI card, data table (virtualized) + mobile card list, filter chips + bottom-sheet filters, comparison dialog (two columns on desktop, stacked on mobile), toast with Undo, file dropzone with progress, stepper (Upload → Validate → Review → Report), badge/chip set (Auto, Manual, Possible match, Verify, Dependent, Class A/B/C), skeleton loaders, empty states, confirm dialogs.

### 9.6 Responsive behavior
| Breakpoint | Behavior |
|---|---|
| < 640 px | Drawer + bottom nav; cards instead of tables; filters in bottom sheet; sticky primary action bar. |
| 640–1023 px | Icon rail; compact tables with horizontal scroll and sticky first columns. |
| ≥ 1024 px | Full side panel; full tables; side-by-side comparison dialog. |

### 9.7 Accessibility
Keyboard navigable (focus order, visible focus ring, skip link); ARIA roles for table, dialog, tabs and live regions (toasts, progress); screen-reader labels for icons and chips; respects `prefers-reduced-motion`; text resizable to 200%.

---
