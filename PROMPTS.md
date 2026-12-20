# PROMPTS.md — ContextGuard AI

## Disclosure

Ye project **Klymb hackathon (18–20 Dec 2026)** ke dauraan banaya gaya hai.
- **Project:** ContextGuard AI (Problem 1 — Context War)
- **Live URL:** https://contextguard-ai.netlify.app/
- **Public API:** `POST https://contextguard-ai.netlify.app/api/context-war`
- **GitHub:** https://github.com/rdsteam18/ContextGuard-AI

AI tools ka istemaal coding, debugging aur testing me hua hai. Saara code maine test, verify aur revise kiya hai. Koi pre-built project reuse nahi hua.

---

## Entry 1 — Problem Pick (Context War)

1. **Prompt jo diya (short me):**
   Hackathon ke problems me se aisa problem chunne me madad chahiye tha jiska API contract clear ho aur automated testing se sachchi accuracy naapi ja sake.
2. **AI ne kya banaya:**
   Problem 1 (**Context War**) suggest kiya — jisme ek public `POST /api/context-war` endpoint ko `case_id`, `question` aur up to 30 `documents` bhejne par strict JSON (`case_id`, `decision`: `eligible | ineligible | insufficient_info`, aur 1–5 distinct original `evidence` IDs) dena hota hai.
3. **Maine kya test kiya aur kya fail hua:**
   Challenge schema aur scoring formula (`40` decision points + `120 × matching / (actual + expected)` evidence points) check kiya. Koi code fail nahi hua, kyunki ye design/selection step tha.
4. **Kya revise/fix kiya:**
   Simple stateless architecture chuna (Vanilla HTML/CSS/JS dashboard + Node.js/Netlify Functions backend, bina database/login ke), taaki har request independently evaluate aur verify ho sake.

---

## Entry 2 — Pehla Version Aur Demo Case Verification

1. **Prompt jo diya (short me):**
   Rules-based placement eligibility engine, Netlify Function endpoint (`/api/context-war`) aur demo cases (`CW-001`, `CW-002`, `CW-003`) banane aur test karne ko kaha.
2. **AI ne kya banaya:**
   Authority classification (`final` vs `draft` vs unofficial rumors), policy parsing (`CGPA`, `backlogs`, `attendance`), student fact resolution, minimal evidence selector (`1–5` IDs) aur strict request/response validator.
3. **Maine kya test kiya aur kya fail hua:**
   Official demo case `CW-001` test kiya — `eligible` aur `["D1", "D3", "D5"]` sahi aaya (`D2` draft policy aur `D4` senior ka message ignore hue). Baad me jab correction regex par regression test chalaya, to `"CGPA changed from 7.2 to 6.9."` fail hua kyunki regex `7.2` ke decimal point `.` par ruk jaata tha.
4. **Kya revise/fix kiya:**
   `src/engine/corrections.mjs` me `cgpaCorrection` regex ko `(?:(?!\.\s)[^;]){0,60}?` kiya taaki decimal values (`7.2 to 6.9`) sahi parse hon bina sentence boundary tode. Saare unit tests pass ho gaye.

---

## Entry 3 — Latency / Timeout Attack (13–189s vs 30s Judging Limit)

1. **Prompt jo diya (short me):**
   API response slow aa raha tha (kuch AI-enabled runs me `13–18s+` aur slow/retry calls me `189s` tak timeout risk tha, jabki judging limit `30s` hai). Deterministic fast path, fallback timeout aur safe JSON response ensure karne ko kaha.
2. **AI ne kya banaya:**
   - Deterministic-first engine (`src/engine/analyzer.mjs`) jo pehle rules/regex se final policy, CGPA, backlogs aur corrections nikaalta hai.
   - Gemini fallback wrapper (`src/ai/fallback.mjs`) jisme per-model timeout aur `401/403` par retry rokna shamil hai.
   - Live Gemini check (`scripts/verify-gemini.mjs`) aur production smoke/concurrency audit.
3. **Maine kya test kiya aur kya fail hua:**
   - Live Gemini check me `gemini-2.5-flash-lite`, `gemini-2.5-flash`, aur `gemini-2.5-pro` ne `HTTP 404: NOT_FOUND` diya.
   - Ek doosre Netlify site (`contextguardai.netlify.app`) par `AI_ENABLED=true` tha, jiski wajah se `insufficient_info` cases (jaise `equal_authority_conflict`, `missing_evidence`, `H-016`, `CW-003`) **12.9s–17.8s** le rahe the aur `H-016` galat `eligible` return hua.
4. **Kya revise/fix kiya:**
   Official production deployment **`https://contextguard-ai.netlify.app`** par **`AI_ENABLED=false`** aur **`AI_MODE=fallback`** set karke Gemini disable rakha, aur deterministic fast path ko primary engine banaya. Ab ineligible case (`CGPA 6.4`), eligible aur insufficient_info — sab **~0.4s–1.2s** me valid JSON lautate hain.

---

## Entry 4 — Edge Cases, Adversarial & Holdout Testing

1. **Prompt jo diya (short me):**
   Khaali documents, galat JSON format, duplicate IDs, >30 documents, prompt injection, entity disambiguation, corrections, counterfactual boundaries aur unfamiliar policy formats test karne ko kaha.
2. **AI ne kya banaya:**
   - 20 API client unit tests (`tests/api-client.test.mjs`)
   - 15 minimal evidence optimizer tests (`tests/evidence-optimizer.test.mjs`)
   - 100 adversarial cases / 3,000 documents (`tests/adversarial/generate-cases.mjs`)
   - 20 holdout policy cases (`tests/holdout/holdout.test.mjs`)
   - 26 Playwright Chromium browser tests (`tests/ui/dashboard.spec.mjs`)
3. **Maine kya test kiya aur kya fail hua:**
   - Pehle 100-case adversarial run me **90/100** pass hue; sab 10 failures `entity_disambiguation` (`ADV-071`–`ADV-080`) me the kyunki `<Company> Solutions` aur `<Student> Kumar` prefix match ho rahe the.
   - Pehle holdout run me **12/20** pass hue; `H-002` (strict `>`), `H-003/004` (branch), `H-005/006` (graduation year), `H-007/008` (attendance phrasing), aur `H-019` (prior placement offer) fail hue.
4. **Kya revise/fix kiya:**
   - `src/engine/policy.mjs` aur `src/engine/corrections.mjs` me exact policy/student subject matching lagaya — adversarial score **100/100** hua.
   - `src/engine/policy.mjs`, `src/engine/corrections.mjs`, aur `src/engine/reasoning.mjs` me strict `gt`/`lt` comparison, `branch`, `graduation_year`, `attendance must be at least`, aur `has_other_offer` generic parsing add ki, aur `optimizeEvidence()` integrate kiya — holdout score **20/20** hua.
   - Request validation ne khaali documents, malformed JSON, duplicate IDs, aur 31 documents par `HTTP 400`, aur `GET` par `HTTP 405` sahi return kiya.

---

## Entry 5 — Final Production Verification (All Under 30s)

1. **Prompt jo diya (short me):**
   Live production URL (`https://contextguard-ai.netlify.app/api/context-war`) par final smoke checks, benchmarks, Playwright tests aur concurrent 30-document load test chalane ko kaha.
2. **AI ne kya banaya:**
   Automated production smoke check script (20 checks), concurrent load test (`1`, `1`, `5`, `10`, `20` parallel 30-doc requests), aur final documentation (`README.md`, `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/SUBMISSION.md`).
3. **Maine kya test kiya aur kya fail hua:**
   Live site par koi test fail nahi hua:
   - **20/20** production smoke checks passed (HTTP 200, CSP, security headers, `/.env` 404, `adversarial-cases.json` 404, schema, 400/405).
   - **100/100** adversarial benchmark cases passed (`100.00/100`, avg `414.99 ms`, p95 `445 ms`, `0` invalid).
   - **20/20** holdout cases passed.
   - **26/26** Playwright browser tests passed (mobile `320px` se desktop `1440px`).
   - **3/3** demo benchmark cases passed (`100.00/100`).
   - **37/37** concurrent full 30-document requests passed (`initial`: `1,213 ms`, `warm`: `464 ms`, `max`: `1,232 ms`, `0` timeouts, `0` errors).
   - Local `npm test`: **140/140** passed; `npm audit --omit=dev`: `0` vulnerabilities.
4. **Kya revise/fix kiya:**
   Production version ko commit `f4f60b3` par freeze rakha (kisi paid service ya live Gemini dependency ke bina), taaki judging window (21–26 Dec 2026) me sab requests 30 second ke kaafi andar (~0.4s–1.2s) aur reliable rahen.
