# ContextGuard AI V2 — Security & Privacy Architecture

## Browser-First Privacy

- Original uploaded files (PDF, DOCX, XLSX, CSV, images) remain **in the browser** by default and are **not** uploaded to external services.
- Only validated extracted text (`id` + `text`) is sent to `/api/context-war` when the user clicks **Analyze**.
- Persistent case history (IndexedDB) and any optional external AI assistant (Gemini) require **explicit user opt-in**.
- Users must be able to clear all local history and cached files with one action.

## Integrity vs. Authenticity Disclaimer

- A readable file, valid magic-byte signature, or matching SHA-256 fingerprint verifies **format and byte consistency only**.
- ContextGuard AI **never claims** that a file or SHA-256 hash proves official issuer authenticity.

## Planned Security Controls

| Control | Phase | Purpose |
| --- | --- | --- |
| File signature validation (magic bytes) | V2.2 | Reject renamed executables / spoofed MIME types |
| Decompression & size limits (`10 MB` / file, `50 MB` total) | V2.2/V2.3 | Prevent zip bombs / OOM on 8 GB laptops |
| OCR page cap (`20` pages) & cancel button | V2.4 | Prevent runaway CPU/memory usage |
| Safe DOM rendering + `DOMPurify` | V2.2 | Prevent XSS in previews and reports |
| Prompt-injection resistance | Existing + V2.5 | Untrusted document isolation |
| Strict CSP (`netlify.toml`) | Existing | Block unauthorized scripts/connections (update carefully when adding Workers/blob previews) |
| Sensitive data deletion | V2.6 | One-click IndexedDB purge |

## Secrets & AI Policy

- `.env` and API keys are gitignored and never bundled in `dist/`.
- Gemini remains **disabled** (`AI_ENABLED=false`, `AI_MODE=fallback`) until a supported model/key is explicitly verified and opted into.
