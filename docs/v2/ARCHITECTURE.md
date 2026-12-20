# ContextGuard AI V2 — Architecture

> **Status:** V2.1 Development Foundation (only existing V1 deterministic engine & dashboard are implemented; V2 modules below are planned).

## Overview

V2 extends the frozen V1 **Context War** eligibility engine into a browser-first **Advanced Document Intelligence Platform** while preserving full compatibility with `POST /api/context-war`.

## Design Principles

1. **V1 Isolation:** `main` branch and `https://contextguard-ai.netlify.app` remain completely untouched during hackathon judging (Dec 21–26, 2026).
2. **Browser-First Processing:** Heavy parsing, hashing, and OCR run locally in the browser using Web Workers and lazy-loaded modules to respect 8 GB RAM / dual-core laptops (Intel i5-7300U) and keep raw documents off external servers.
3. **Zero Silent Truncation:** Extracted text is never silently truncated or omitted to fit the 1 MB backend JSON payload limit; users are informed if payload limits are approached.
4. **Deterministic Core:** Existing authority resolution, correction chains, conflict detection, and `optimizeEvidence()` remain the authoritative reasoning path.

## Planned Modular Architecture

| Module | Status | Responsibility |
| --- | --- | --- |
| App bootstrap & routing | Existing (`index.html`, `dashboard.mjs`) | Entry point & client views |
| Reusable UI components | Planned | Uploader, progress, diff, theme, i18n |
| Dashboard & workspace pages | Existing (V1 dashboard) | Case editing & result inspection |
| File upload & ingestion | Planned (V2.2) | Multi-file drag & drop, queue (max 2 concurrent) |
| PDF extraction | Planned (V2.3) | PDF.js text & page mapping |
| DOCX extraction | Planned (V2.3) | Mammoth.js text extraction |
| XLSX & CSV extraction | Planned (V2.3) | SheetJS CE & Papa Parse |
| TXT & JSON processing | Planned (V2.2) | Native UTF-8 & JSON parsing |
| OCR processing (EN + HI) | Planned (V2.4) | Tesseract.js in Web Worker (max 20 pages) |
| Document viewer | Planned (V2.4) | PDF/image preview with evidence highlight |
| Metadata & SHA-256 hashing | Planned (V2.2) | Web Crypto API fingerprint |
| Document verification | Planned (V2.5) | Signature & integrity checks (no authenticity claim) |
| Intelligence & reasoning | Existing (`src/engine/`) | Deterministic eligibility & conflict engine |
| Evidence mapping | Existing (`evidence-optimizer.mjs`) + Planned page refs | Minimal 1–5 proof citations |
| Report generation | Planned (V2.6) | PDF, JSON, CSV, printable reports |
| IndexedDB persistence | Planned (V2.6) | Opt-in local case history |
| Web Workers | Planned (V2.3/V2.4) | Off-main-thread extraction & OCR |
| Security utilities | Planned (V2.2+) + Existing `validator.mjs` | File signature, DOMPurify, CSP |
| API services | Existing (`api-client.mjs`, `context-war.mjs`) | Competition JSON API |
| Optional AI integration | Existing (disabled by default) | Explicit opt-in Gemini assistant |
| Unit & integration tests | Existing (`tests/`) | Node.js Test Runner |
| Browser automation | Existing (`playwright.config.mjs`) | Playwright Chromium |
| PWA infrastructure | Planned (V2.7) | Manifest, service worker, offline shell |

## Hardware & Runtime Constraints

- Target dev machine: Dell Latitude 5480 (~8 GB RAM, Intel i5-7300U, Windows PowerShell).
- No Docker, no database server, no heavy framework migration.
- Lazy loading + max `2` concurrent extraction workers.
