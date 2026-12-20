# ContextGuard AI V2 — Deployment Isolation

## Side-by-Side Comparison

| Property | Frozen V1 (DO NOT TOUCH) | Development V2 |
| --- | --- | --- |
| Local workspace | `C:\Projects\ContextGuard-AI` | `C:\Projects\ContextGuard-AI-V2` |
| Git branch | `main` (tag `v1.0.0-hackathon` at `f4f60b3`) | `v2-document-intelligence` |
| Local dev port | `8888` | `8889` |
| Target Netlify URL | `https://contextguard-ai.netlify.app` | `https://contextguardai.netlify.app` |
| Netlify site ID | `672eafff-ca27-4290-b239-2c8a393db15d` | **Different account/team — NOT linked via CLI in V2.1** |
| Node runtime | `22` | `22` |
| Production deploy in V2.1 | **NO (frozen Dec 21–26, 2026)** | **NO (foundation only)** |

## Netlify Linking Status (V2.1)

When checking `npx netlify sites:list` under the current CLI account (`RDS TEAM` / `katajo9113`):
- `contextguard-ai.netlify.app` (`672eafff-ca27-4290-b239-2c8a393db15d`) IS in `katajo9113` (frozen V1 — must **not** be linked to V2).
- `contextguardai.netlify.app` (without hyphen) is **NOT** in `katajo9113` (it belongs to a different Netlify account/team).

**Protection Rule Followed:** Because V2's target site ID cannot be accessed from the currently authenticated CLI account, V2 workspace has **no `.netlify/state.json` link** to avoid any risk of overwriting V1.

### To Link V2 Safely in a Future Phase
1. Sign into the Netlify dashboard account owning `contextguardai.netlify.app`.
2. Verify its **Site ID** is different from `672eafff-ca27-4290-b239-2c8a393db15d`.
3. Configure branch deploys / production branch to **`v2-document-intelligence` only** (never `main`).
4. Set `AI_ENABLED=false` and `AI_MODE=fallback` on that V2 site before deploying.
