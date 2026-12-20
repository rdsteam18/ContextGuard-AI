# ContextGuard AI — Security

## Threat Model

The application processes untrusted document packets that may contain misleading claims, conflicting records, malformed JSON, excessive payloads, and embedded prompt-injection instructions.

## Security Controls

- Server-side API key storage (`.env` gitignored; never included in `dist/`).
- Request structure, field type, document count (1–30), duplicate ID, and payload size (1 MB) validation.
- Strict response schema validation enforcing original document IDs and 1–5 unique citations.
- Safe DOM rendering in the dashboard (`textContent`, no `innerHTML` for untrusted input).
- Policy authority resolution and official correction validation.
- Request timeout and user cancellation handling.
- Document-level prompt injection resistance rules in `src/ai/prompts.mjs`.
- Netlify security headers including CSP (`script-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.
- API function responses include `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, and `X-Content-Type-Options: nosniff`.

## Public API

The competition requires an unauthenticated public endpoint. No login, CAPTCHA, or client API key is enforced.

## Data Handling

Case evaluation operates statelessly without persistent database storage. `data/adversarial-cases.json` is excluded from the public `dist/` build via `build.mjs`.

## Known Limitations

Prompt instructions alone cannot guarantee protection against all prompt-injection attacks. Automated tests and `scripts/production-audit.mjs` provide regression coverage but do not constitute a complete security certification.
