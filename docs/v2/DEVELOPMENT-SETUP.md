# ContextGuard AI V2 — Development Setup

## Workspaces

| Edition | Path | Branch | Local Port |
| --- | --- | --- | :---: |
| Frozen V1 | `C:\Projects\ContextGuard-AI` | `main` (`v1.0.0-hackathon` at `f4f60b3`) | `8888` |
| Development V2 | `C:\Projects\ContextGuard-AI-V2` | `v2-document-intelligence` | `8889` |

## Prerequisites

- Node.js `22` (matches `netlify.toml` `NODE_VERSION = "22"`)
- npm
- Git

## Running V2 Locally

```powershell
Set-Location "C:\Projects\ContextGuard-AI-V2"
npm ci
npm run build
npm run dev
```

Open: `http://localhost:8889`

## Running Verification Tests (V2)

```powershell
$env:AI_ENABLED = "false"
npm run check
npm test
npm run build
Remove-Item Env:AI_ENABLED
```

## Rules

- Never run V2 commands inside `C:\Projects\ContextGuard-AI` (`main`).
- Never deploy V2 to `https://contextguard-ai.netlify.app`.
- Do not install all planned V2 packages upfront — install per phase.
