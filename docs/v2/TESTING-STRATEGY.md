# ContextGuard AI V2 — Testing Strategy

## Existing Baseline Suites (Preserved in V2)

- **Unit & Integration Tests (`npm test`):** Node.js Test Runner (backend engine, API client, optimizer, holdout).
- **Syntax Check (`npm run check`):** `node --check netlify/functions/context-war.mjs`.
- **Production Build Audit (`npm run build` & `npm run audit:production`):** Verifies `dist/` integrity and excludes secrets/benchmark answers.
- **Browser Automation (`npm run test:ui`):** Playwright Chromium (`workers: 1` for 8 GB RAM laptops). Use `PLAYWRIGHT_BASE_URL=http://localhost:8889` for V2 against `npm run dev:local`.
- **Known Low-RAM Note:** Under ~1.4 GB free physical RAM, `Cancel analysis works` (1s mock delay) may hit a timing race when running the full Playwright suite; rerun individually if needed (`npx playwright test -g "Cancel analysis works"`).

## Planned V2 Test Suites (Future Phases)

- **V2.2:** File signature spoofing, duplicate SHA-256 detection, 10 MB / 50 MB limit enforcement, XSS sanitization.
- **V2.3:** Sample PDF, DOCX, XLSX, CSV extraction fidelity & zero silent truncation tests.
- **V2.4:** OCR tests for English/Hindi images, 20-page cap, cancellation, worker cleanup.
- **V2.5:** Page-level citation mapping & multi-document conflict highlighting.
- **V2.6:** PDF/JSON/CSV report export & IndexedDB opt-in/delete tests.
- **V2.7:** Theme, English/Hindi i18n, PWA offline shell, accessibility & CSP tests.

## Hardware-Friendly Execution

- Keep Playwright `workers: 1`.
- Never run V1 and V2 dev servers simultaneously unless necessary.
- Do not run load tests against the frozen V1 endpoint during Dec 21–26, 2026.
