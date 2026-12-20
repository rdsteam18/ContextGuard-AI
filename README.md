# ContextGuard AI — V2.1.2

**Evidence-first campus placement eligibility & document intelligence platform (`v2-document-intelligence` branch).**

> **Deployment Status:** **LOCAL IMPLEMENTATION COMPLETE — DEPLOYMENT BLOCKED.**
> Production deployment to `https://contextguardai.netlify.app` is pending authentication with the Netlify account/team that owns that site. The frozen V1 hackathon site (`https://contextguard-ai.netlify.app`, site ID `672eafff-ca27-4290-b239-2c8a393db15d`) remains untouched.

## V2.1.2 Upgrades

- **Policy Ratification Engine** (`src/engine/authority.mjs`, `src/engine/policy.mjs`): Promotes officially ratified/approved drafts while rejecting pending/negated/unofficial/cross-company/prompt-injected approvals, detecting conflicting ratified drafts, and respecting supersession by newer final policies.
- **Percentage-Only Academic Records** (`src/engine/corrections.mjs`, `src/engine/reasoning.mjs`): Recognizes percentage-only marksheets when CGPA is required and returns `insufficient_info` (never converting or inferring CGPA), while allowing independent disqualifiers (e.g., active backlogs) to take precedence.
- **Explainable Decision Panel** (`POST /api/context-war/explain`, `Why this decision` UI): Structured reasoning trace generated from the actual engine showing effective policy, ratification/correction/supersession relationships, passed/failed/missing/conflicting requirements, and ignored documents with safe DOM rendering (`textContent`). The competition endpoint `POST /api/context-war` remains strictly `{ case_id, decision, evidence }`.
- **Five Prominent One-Click Demos**: Eligible student, CGPA below requirement, Active backlog, Official correction, and Prompt injection resistance — each loads real documents and executes the real API workflow.
- **Deterministic Cancellation Test**: Replaced the 1s `setTimeout` mock with a Promise gate in `tests/ui/dashboard.spec.mjs`.

## Local Development (`http://localhost:8889`)

```powershell
Set-Location "C:\Projects\ContextGuard-AI-V2"
npm run build
npm run dev:local
```

## Verified V2.1.2 Local Results (`http://localhost:8889`, `AI_ENABLED=false`)

| Suite | Result |
| --- | --- |
| Unit + Holdout + Ratification + Percentage (`npm test`) | **154 / 154 passed** (`0` fail) |
| Adversarial benchmark (`npm run benchmark:advanced`) | **100 / 100 perfect** (`100.00/100`, avg `3.47 ms`, p95 `9 ms`, `0` invalid) |
| Demo benchmark (`tests/benchmark.mjs`) | **3 / 3 perfect** (`100.00/100`) |
| Playwright Chromium UI tests (`npm run test:ui`) | **32 / 32 passed** (`34.9s`) |
| Production build audit (`npm run audit:production`) | **Passed** (`10` files, `55,524 bytes` / `0.05 MB`, `0` failures) |

## Deployment Provenance
- **Intended V2 Website:** `https://contextguardai.netlify.app` *(pending account access)*
- **Intended V2 Public API:** `POST https://contextguardai.netlify.app/api/context-war`
- **Deployed Commit / Deployment ID / Verified Date:** Pending V2 Netlify account authorization and deployment.
- **Frozen V1 Website (unchanged):** `https://contextguard-ai.netlify.app` (tag `v1.0.0-hackathon` at `f4f60b35210dc98a5709910b906cf9571bc53119`)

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
