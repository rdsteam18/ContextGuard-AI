# ContextGuard AI — API Reference

## Endpoint

`POST /api/context-war`

- **Authentication**: None (public endpoint)
- **Request Content-Type**: `application/json`
- **Response Content-Type**: `application/json; charset=utf-8`
- **Cache-Control**: `no-store`

## Request Schema

| Field | Type | Required |
| --- | --- | --- |
| `case_id` | String | Yes |
| `question` | String | Yes |
| `documents` | Array | Yes (1–30 items) |
| `documents[].id` | String | Yes (unique) |
| `documents[].text` | String | Yes |

## Successful Response

`HTTP 200`

```json
{
  "case_id": "CW-001",
  "decision": "eligible",
  "evidence": ["D1", "D3", "D5"]
}
```

### Decision Values
- `eligible`
- `ineligible`
- `insufficient_info`

### Evidence Constraints
- Minimum 1 document ID, maximum 5 document IDs.
- No duplicate IDs.
- Every ID must exist in the original request.
- Original spelling and case are preserved exactly.

## Evidence Selection

- **Eligible**: applicable final policy and minimal sufficient proof of all requirements.
- **Ineligible**: applicable final policy and sufficient proof of at least one disqualifier.
- **Insufficient info (missing)**: applicable policy and relevant pending/missing notice, when available.
- **Insufficient info (conflict)**: applicable policy and conflicting authoritative records.

## Error Responses

| HTTP Status | Meaning |
| --- | --- |
| `400` | Invalid JSON, missing fields, duplicate IDs, or invalid document count |
| `405` | Unsupported HTTP method |
| `413` | Request body exceeds 1 MB |
| `500` | Internal processing failure |

Technical errors are never returned as eligibility decisions.

## Scoring Formula

- Correct decision: **40 points**
- Evidence score: `120 × matching IDs / (submitted ID count + expected ID count)` (max **60 points**)
- Maximum total score: **100 points**

## Deployment

- **Live Base URL:** `https://contextguard-ai.netlify.app`
- **Production Endpoint:** `POST https://contextguard-ai.netlify.app/api/context-war`
