# ContextGuard AI V2 — Dependency Plan

> **Rule:** None of the new planned packages below are installed in V2.1. Install incrementally per phase.

## Existing Dependencies (Verified in V2.1)

| Package | Role | Scope | License |
| --- | --- | --- | --- |
| `@playwright/test` (`^1.66.1`) | Browser automation (Chromium) | devDependency | Apache-2.0 |
| `netlify-cli` (`^27.31.0`) | Local dev server & deploys | devDependency | MIT |

## Planned Future Dependencies

| Package | Purpose | Phase | License | Runtime | Bundle / RAM Notes |
| --- | --- | --- | --- | --- | --- |
| `vite` | Modular build & lazy-loaded chunks | V2.2 | MIT | Build-time only | Zero runtime cost |
| `lucide` | SVG line icons | V2.2 | ISC | Browser | Tree-shakeable |
| `pdfjs-dist` | PDF parsing & rendering | V2.3 | Apache-2.0 | Browser (Worker) | Lazy-load; large worker (~1 MB+) |
| `mammoth` | DOCX → text extraction | V2.3 | BSD-2-Clause | Browser (Worker) | Lazy-load |
| SheetJS CE (official CDN/tarball `https://cdn.sheetjs.com/`) | XLSX extraction | V2.3 | Apache-2.0 | Browser (Worker) | Use official SheetJS distribution (not stale npm `xlsx@0.18.5`) |
| `papaparse` | CSV parsing | V2.3 | MIT | Browser (Worker) | Small, fast |
| `tesseract.js` | EN + HI OCR | V2.4 | Apache-2.0 | Browser (Worker) | Very heavy language data; lazy-load & cap at 20 pages |
| `file-type` | Magic-byte file signature checks | V2.2 | MIT | Browser | Small, ESM |
| `dompurify` | HTML sanitization for previews | V2.2 | MPL-2.0 / Apache-2.0 | Browser | Small, mandatory before any HTML rendering |
| `idb` | Lightweight IndexedDB wrapper | V2.6 | ISC | Browser | ~1 KB gzipped; opt-in history |
| `jspdf` + `jspdf-autotable` | PDF investigation reports | V2.6 | MIT | Browser | Lazy-load on export click |
| `vite-plugin-pwa` | Manifest & service worker | V2.7 | MIT | Build-time only | Cache app shell only; never cache sensitive cases |

## Compatibility & Security Rules

- Verify `npm audit --omit=dev` after each phase install.
- All extraction/OCR packages must remain **browser-only** and **lazy-loaded** to keep Netlify Functions fast and 8 GB RAM usage safe.
- No Docker, no server-side database drivers, no large UI framework migration.
