# ContextGuard AI — Hackathon Submission

## Challenge
**Problem 1 — Context War**

## Project Tagline
Decisions backed by evidence, not assumptions.

## Short Description
ContextGuard AI is an evidence-first campus placement eligibility agent that analyzes authoritative policies, student records, official corrections, and conflicting information to produce accurate decisions supported by minimal sufficient evidence.

## Problem
Placement eligibility decisions can be distorted by outdated policies, misleading messages, missing records, and unresolved conflicts.

## Solution
ContextGuard AI resolves policy authority, applies official corrections, evaluates eligibility requirements, and selects a compact evidence set containing no more than five original document IDs.

## Key Differentiators
- Deterministic primary reasoning engine
- Integrated minimal sufficient evidence optimization (`optimizeEvidence`)
- Authority-aware final-vs-draft policy resolution
- Official correction and correction-chain handling
- Equal-authority conflict detection
- Exact student and company disambiguation
- Optional Gemini integration with fallback and strict validation (disabled by default pending model availability)
- Interactive responsive dashboard with JSON import/export and accessibility support
- Strict competition-compatible JSON output

## Verified Production Benchmarks (`https://contextguard-ai.netlify.app`)
- **100** adversarial cases / **3,000** documents (live API): **100/100** perfect, **`100.00/100`** average score, avg latency **`414.99 ms`**, p95 **`445 ms`**, **0** invalid responses
- **20** production smoke checks (live URL/API, headers, CSP, secret protection, 400/405): **20/20** passed
- **20** holdout cases (live API): **20/20** passed
- **3** official demo cases (live API): **3/3** perfect (`100.00/100`)
- **26** Playwright Chromium UI tests (live URL): **26/26** passed
- **140** unit + holdout tests (`npm test`, local): **140/140** passed

## Technology
HTML, CSS, JavaScript, Node.js, Netlify Functions, Google Gemini (optional), Node.js Test Runner, and Playwright.

## Submission Links
- **Live application**: https://contextguard-ai.netlify.app
- **Public API**: https://contextguard-ai.netlify.app/api/context-war
- **GitHub repository**: https://github.com/rdsteam18/ContextGuard-AI
