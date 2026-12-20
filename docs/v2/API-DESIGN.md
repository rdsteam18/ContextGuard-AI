# ContextGuard AI V2 — API Design

## Preserved V1 Competition Contract

`POST /api/context-war` remains **100% unchanged**:

- Request: `{ "case_id": string, "question": string, "documents": [{ "id": string, "text": string }] }` (1–30 documents, max 1 MB body)
- Response (`200`): `{ "case_id": string, "decision": "eligible" | "ineligible" | "insufficient_info", "evidence": [1–5 unique original document IDs] }`
- Error codes: `400` (invalid JSON / missing fields / duplicate IDs / >30 docs), `405` (non-POST), `413` (>1 MB), `500` (internal error)
- Headers: `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`

## Payload Limits Alignment

| Layer | Limit | Behavior When Exceeded |
| --- | --- | --- |
| Browser file upload (proposed V2.2) | `10 MB` per file / `50 MB` total | Reject cleanly with user error |
| Backend JSON body (V1 current) | `1 MB` UTF-8 | Returns HTTP `413`; V2 UI must warn **before** sending — never silently truncate extracted text |
| Document count | `1–30` | Reject cleanly with validation error |
| Evidence citations | `1–5` unique original IDs | Enforced by validator & optimizer |

## Optional Future V2 Endpoints (Planned — Not Implemented)

- No new backend endpoints are added in V2.1.
- Raw file uploads are intentionally **not** sent to Netlify Functions; extraction happens client-side in Web Workers.
