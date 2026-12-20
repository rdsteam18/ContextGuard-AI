# ContextGuard AI V2 — Feature Roadmap

Status legend: **Implemented** | **Planned** | **Blocked**

| Phase | Scope | Status |
| --- | --- | --- |
| **V2.1** | Isolated worktree, branch, tag `v1.0.0-hackathon`, `platform.mjs`, port `8889`, architecture/security/data docs | **Implemented (this phase)** |
| **V2.2** | Multi-file upload, drag & drop, TXT/JSON ingestion, automatic doc IDs, duplicate detection, SHA-256 metadata, file signature checks, editable extracted text | Planned |
| **V2.3** | PDF.js, Mammoth.js (DOCX), SheetJS CE (XLSX), Papa Parse (CSV) in Web Workers (max 2 concurrent) | Planned |
| **V2.4** | Scanned PDF & image OCR (JPG/JPEG/PNG/WebP) with Tesseract.js (EN + HI, max 20 pages), cancellation, document viewer | Planned |
| **V2.5** | Page-level source mapping, document classification, policy version comparison, enhanced entity/conflict/evidence highlighting | Planned |
| **V2.6** | Investigation reports (PDF via jsPDF/AutoTable, JSON, CSV, printable), opt-in IndexedDB case history | Planned |
| **V2.7** | English & Hindi UI, Dark/Light/System themes, PWA manifest/offline shell, accessibility & security audit | Planned |
| **V2.8** | Optional Gemini document assistant (explicit user opt-in; blocked until supported model/key verified) | Planned / Blocked on model access |

## Note on V1 Features Preserved

Existing V1 deterministic reasoning, dashboard, JSON import/export, theme toggle, API client, 100 adversarial tests, 20 holdout tests, and 26 Playwright UI tests remain intact in V2.
