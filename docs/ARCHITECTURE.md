# ContextGuard AI — System Architecture

## Design Goals

- Accurate eligibility decisions.
- Minimal sufficient evidence (1–5 original document IDs).
- Low response latency.
- Reliable public API with no unnecessary infrastructure.
- Resistance to misleading records and document-level prompt injection.

## Application Layers

- **Presentation Layer** (`index.html`, `assets/css/dashboard.css`, `assets/js/dashboard.mjs`, `assets/js/api-client.mjs`): Interactive dashboard with case editor, demo library, JSON import/export, theme toggle, cancellation, focus management, and strict client-side validation.
- **API Layer** (`netlify/functions/context-war.mjs`): Public `POST /api/context-war` endpoint with CORS, body-size enforcement, and strict request/response validation.
- **Reasoning Layer** (`src/engine/`): Entity resolution, final-vs-draft policy selection, official correction chain resolution, equal-authority conflict detection, requirement evaluation, and deterministic decision generation.
- **Evidence Layer** (`src/utils/evidence-optimizer.mjs`, `src/engine/evidence.mjs`): Minimal sufficient proof selection integrated into `evaluateRequirements()`. Shared proof records are cited only once.
- **Optional AI Layer** (`src/ai/gemini.mjs`, `src/ai/fallback.mjs`, `src/ai/prompts.mjs`): Optional Gemini integration with fallback, timeouts, hardened prompt instructions, and semantic guard validation. Disabled by default (`AI_ENABLED=false`).

## Data Flow

1. Receive case packet via `POST /api/context-war`.
2. Validate request structure, limits, and unique document IDs.
3. Resolve target student and company (exact normalized entity matching).
4. Resolve policy authority (final overrides draft).
5. Apply valid official corrections and correction chains.
6. Evaluate all parsed policy requirements (CGPA inclusive/strict, active backlogs, attendance, branch, graduation year, prior placement offers).
7. Determine eligibility decision (disqualifier > conflict/missing > eligible).
8. Optimize minimal sufficient evidence (1–5 IDs).
9. Validate final response schema against original request IDs.
10. Return competition-compatible JSON.

## Infrastructure

Static frontend (`dist/`) + Netlify serverless functions (`netlify/functions/`). No persistent database is required.
