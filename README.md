# ContextGuard AI

**Evidence-first campus placement eligibility agent.**

ContextGuard AI is a campus placement reasoning system built for the **Context War** hackathon challenge. It evaluates student eligibility using authoritative policies, official academic records, corrections, and minimal sufficient evidence.

## Problem Statement

Placement offices receive numerous records containing outdated policies, conflicting information, unofficial messages, and incomplete student data.

ContextGuard AI processes the complete document packet and returns an eligibility decision supported by no more than five original document IDs.

## Core Features

- Deterministic eligibility reasoning (`eligible`, `ineligible`, `insufficient_info`)
- Final-versus-draft policy resolution
- Official record correction handling & correction chains
- Equal-authority conflict detection
- Exact student and company disambiguation
- Missing-information detection vs. negative facts
- Minimal sufficient evidence selection (`optimizeEvidence`)
- Prompt injection resistance measures
- Optional Google Gemini integration with fallback & strict output validation
- Interactive case analysis dashboard with JSON case import and result export
- Responsive light and dark themes (accessibility & keyboard navigation)
- Automated unit, API-client, optimizer, holdout, adversarial, and Playwright browser testing

## Technology Stack

| Component | Technology |
| --- | --- |
| Frontend | HTML, CSS, JavaScript (Vanilla ES Modules) |
| Backend | Node.js |
| API | Netlify Functions |
| AI integration | Google Gemini (optional, disabled by default) |
| Unit testing | Node.js Test Runner |
| Browser testing | Playwright (Chromium) |
| Deployment | Netlify |
| Database | Not required |

## Architecture

`Request validation → Entity resolution → Policy resolution → Correction handling → Requirement evaluation → Decision generation → Minimal evidence optimization → Response validation`

The deterministic engine is the primary reasoning mechanism. Gemini integration is optional and controlled through server-side environment variables (`AI_ENABLED=false` by default).

## Local Development

Requirements:
- Node.js `>=22`
- npm
- Git

```bash
npm ci
npm run build
npm run dev
```

Open: `http://localhost:8888`

## API Endpoint

`POST /api/context-war` (`Content-Type: application/json`)

Example request:
```json
{
  "case_id": "CW-001",
  "question": "Does Asha qualify for the Nexa drive?",
  "documents": [
    {
      "id": "D1",
      "text": "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs."
    },
    {
      "id": "D3",
      "text": "Official transcript, Asha: CGPA 7.2."
    },
    {
      "id": "D5",
      "text": "Exam cell record, Asha: no active backlogs."
    }
  ]
}
```

Example response:
```json
{
  "case_id": "CW-001",
  "decision": "eligible",
  "evidence": ["D1", "D3", "D5"]
}
```

## Decision Rules

- **Eligible**: every applicable requirement is proven.
- **Ineligible**: at least one authoritative disqualifier is proven.
- **Insufficient information**: required evidence is missing or authoritative records conflict without a proven disqualifier.

## Testing

```bash
npm test
npm run test:ui
npm run test:holdout
npm run test:client
npm run test:optimizer
npm run generate:cases
npm run benchmark:advanced
npm run audit:production
npm run verify:gemini
```

## Verified Production Results (`https://contextguard-ai.netlify.app`)

| Suite | Result |
| --- | --- |
| Adversarial benchmark (live API) | 100 / 100 perfect (`100.00/100`, avg `414.99 ms`, p95 `445 ms`) |
| Production smoke checks (live URL/API) | 20 / 20 passed |
| Holdout tests (live API) | 20 / 20 passed |
| Demo benchmark (live API) | 3 / 3 perfect (`100.00/100`) |
| Playwright browser UI tests (live URL) | 26 / 26 passed |
| Unit + holdout tests (`npm test`, local) | 140 / 140 passed |
| Invalid API responses | 0 |

Production runs in deterministic mode (`AI_ENABLED=false`, `AI_MODE=fallback`, `NODE_VERSION=22`). Live Gemini verification on `gemini-2.5-flash-lite`, `gemini-2.5-flash`, and `gemini-2.5-pro` returned `HTTP 404: NOT_FOUND` on the current API key/endpoint, so `GEMINI_API_KEY` is not configured in Netlify production.

## Security

API keys are stored server-side and excluded from Git and public `dist/` artifacts. Document text is treated as untrusted input. Responses are validated against the original request's document IDs.

The public API requires no user authentication, as specified by the challenge.

## Documentation

- [API Reference](docs/API.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security](docs/SECURITY.md)
- [Hackathon Submission](docs/SUBMISSION.md)

## Deployment

Deployed on Netlify using a static frontend (`dist/`) and serverless API functions (`netlify/functions/`):

- **Live Application:** https://contextguard-ai.netlify.app
- **Public API Endpoint:** `POST https://contextguard-ai.netlify.app/api/context-war`
- **GitHub Repository:** https://github.com/rdsteam18/ContextGuard-AI

Built for the **Context War** hackathon challenge.
