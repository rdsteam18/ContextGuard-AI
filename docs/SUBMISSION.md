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

## Verified Local Benchmarks
- **100** adversarial cases / **3,000** documents: **100/100** perfect, **0** invalid responses
- **20** holdout cases (strict CGPA, branch, graduation year, attendance, historical backlogs, prior offers, correction chains, spoofing, injection): **20/20** passed
- **3** official demo cases: **100.00/100** average score
- **120** unit tests passed (`npm test`)
- **26** Playwright Chromium UI tests passed (`npm run test:ui`)

## Technology
HTML, CSS, JavaScript, Node.js, Netlify Functions, Google Gemini (optional), Node.js Test Runner, and Playwright.

## Submission Links
- **Live application**: Pending deployment
- **Public API**: Pending deployment
- **GitHub repository**: Pending repository verification
