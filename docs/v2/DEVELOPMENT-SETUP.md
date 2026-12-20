# ContextGuard AI V2 — Development Setup

## Workspaces

| Edition | Path | Branch | Local Port |
| --- | --- | --- | :---: |
| Frozen V1 | `C:\Projects\ContextGuard-AI` | `main` (`v1.0.0-hackathon` at `f4f60b3`) | `8888` |
| Development V2 | `C:\Projects\ContextGuard-AI-V2` | `v2-document-intelligence` | `8889` |

## Prerequisites

- Node.js `22+` (Netlify production uses `NODE_VERSION = "22"`; local machine uses `v24.21.0`)
- npm (`11.19.0`)
- Git

## Recommended Local Server (Low RAM — 8 GB Laptops)

Because `netlify dev` carries heavy CLI/proxy startup overhead under tight free physical RAM (`~1.4 GB` free out of `7.88 GB`), V2 provides a zero-dependency local Node.js adapter (`scripts/dev-local.mjs`):

```powershell
Set-Location "C:\Projects\ContextGuard-AI-V2"
npm run build
npm run dev:local
```

Open: `http://localhost:8889`

- Reuses the real `netlify/functions/context-war.mjs` handler for `POST /api/context-war`
- Forces `AI_ENABLED=false` and `AI_MODE=fallback`
- Enforces path traversal protection and 1 MB body limit
- **Local development adapter only — not a production replacement**

## Original Netlify Dev Workflow (Preserved)

```powershell
npm run dev
```

## Running Verification Tests (V2)

```powershell
$env:AI_ENABLED = "false"
$env:BENCHMARK_URL = "http://localhost:8889"
npm run check
npm test
npm run benchmark:advanced
node tests/benchmark.mjs http://localhost:8889/api/context-war

$env:PLAYWRIGHT_BASE_URL = "http://localhost:8889"
npm run test:ui
```

## Rules

- Never run V2 commands inside `C:\Projects\ContextGuard-AI` (`main`).
- Never deploy V2 to `https://contextguard-ai.netlify.app`.
- Do not install all planned V2 packages upfront — install per phase.
