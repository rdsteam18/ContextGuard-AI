import fs from "node:fs";
import { performance } from "node:perf_hooks";

import { scoreCase } from "./scoring.mjs";

const BASE_URL = (
    process.env.BENCHMARK_URL ||
    "http://localhost:8888"
).replace(/\/+$/, "");

const ENDPOINT = `${BASE_URL}/api/context-war`;

const TIMEOUT = Number(
    process.env.BENCHMARK_TIMEOUT || 30000
);

const allCases = JSON.parse(
    fs.readFileSync(
        "data/adversarial-cases.json",
        "utf8"
    )
);

const categoryFilter = process.env.TEST_CATEGORY;

const cases = categoryFilter
    ? allCases.filter(
        item => item.category === categoryFilter
    )
    : allCases;

if (cases.length === 0) {
    throw new Error("No benchmark cases selected.");
}

const results = [];

console.log("\nContextGuard AI — Adversarial Benchmark");
console.log(`Endpoint: ${ENDPOINT}`);
console.log(`Cases: ${cases.length}\n`);

async function runCase(item) {
    const started = performance.now();

    // Never send expected answers to the API.
    const payload = {
        case_id: item.case_id,
        question: item.question,
        documents: item.documents
    };

    try {
        const response = await fetch(ENDPOINT, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },

            body: JSON.stringify(payload),

            signal: AbortSignal.timeout(TIMEOUT)
        });

        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status}`
            );
        }

        const actual = await response.json();

        const scoring = scoreCase(actual, item);

        return {
            case_id: item.case_id,
            category: item.category,

            question: item.question,

            actual,
            expected: item.expected,

            latency: Math.round(
                performance.now() - started
            ),

            ...scoring
        };

    } catch (error) {
        return {
            case_id: item.case_id,
            category: item.category,

            expected: item.expected,

            valid: false,
            decisionCorrect: false,
            evidenceExact: false,

            decisionPoints: 0,
            evidencePoints: 0,
            score: 0,

            latency: Math.round(
                performance.now() - started
            ),

            error: error.message
        };
    }
}

// Stop early if the server cannot be reached.

try {
    const probe = await fetch(BASE_URL, {
        signal: AbortSignal.timeout(5000)
    });

    console.log(
        `Server reachable: HTTP ${probe.status}\n`
    );

} catch {
    console.error(
        "Server unavailable. Start npm run dev first."
    );

    process.exit(1);
}

// Sequential execution avoids excessive RAM usage
// and makes local server behavior easier to diagnose.

for (const item of cases) {
    const result = await runCase(item);

    results.push(result);

    const status = result.score === 100
        ? "PASS"
        : "FAIL";

    console.log(
        `${status} | ${item.case_id} | ` +
        `${item.category.padEnd(25)} | ` +
        `${result.score.toFixed(2).padStart(6)} | ` +
        `${result.latency}ms`
    );
}

const categories = {};

for (const result of results) {
    const group = categories[result.category] ??= {
        cases: 0,
        perfect: 0,
        decisionCorrect: 0,
        evidenceExact: 0,
        totalScore: 0
    };

    group.cases++;

    group.totalScore += result.score;

    if (result.score === 100) group.perfect++;

    if (result.decisionCorrect) {
        group.decisionCorrect++;
    }

    if (result.evidenceExact) {
        group.evidenceExact++;
    }
}

const categorySummary = Object.entries(
    categories
).map(([category, group]) => ({
    category,
    cases: group.cases,
    perfect: group.perfect,

    decisionAccuracy:
        `${(
            group.decisionCorrect /
            group.cases * 100
        ).toFixed(2)}%`,

    evidenceAccuracy:
        `${(
            group.evidenceExact /
            group.cases * 100
        ).toFixed(2)}%`,

    averageScore: Number(
        (
            group.totalScore /
            group.cases
        ).toFixed(2)
    )
}));

const total = results.length;

const averageScore =
    results.reduce(
        (sum, item) => sum + item.score,
        0
    ) / total;

const averageLatency =
    results.reduce(
        (sum, item) => sum + item.latency,
        0
    ) / total;

const perfect = results.filter(
    item => item.score === 100
).length;

const correctDecisions = results.filter(
    item => item.decisionCorrect
).length;

const exactEvidence = results.filter(
    item => item.evidenceExact
).length;

const invalid = results.filter(
    item => !item.valid
).length;

const sortedLatency = results
    .map(item => item.latency)
    .sort((a, b) => a - b);

const p95Latency = sortedLatency[
    Math.ceil(total * 0.95) - 1
];

const failures = results.filter(
    item => item.score < 100
);

const report = {
    generatedAt: new Date().toISOString(),
    endpoint: ENDPOINT,

    summary: {
        total,
        perfect,
        failed: total - perfect,
        invalid,

        averageScore: Number(
            averageScore.toFixed(2)
        ),

        decisionAccuracy: Number(
            (
                correctDecisions / total * 100
            ).toFixed(2)
        ),

        evidenceAccuracy: Number(
            (
                exactEvidence / total * 100
            ).toFixed(2)
        ),

        averageLatency: Number(
            averageLatency.toFixed(2)
        ),

        p95Latency
    },

    categories: categorySummary,
    failures,
    results
};

fs.mkdirSync("reports", {
    recursive: true
});

fs.writeFileSync(
    "reports/adversarial-report.json",
    JSON.stringify(report, null, 2)
);

console.log("\nCATEGORY SUMMARY\n");

console.table(categorySummary);

console.log("\nOVERALL SUMMARY\n");

console.table(report.summary);

if (failures.length > 0) {
    console.log("\nFAILED CASES\n");

    console.table(
        failures.map(item => ({
            case: item.case_id,
            category: item.category,

            expected: item.expected.decision,

            actual:
                item.actual?.decision || "ERROR",

            missing:
                item.missing?.join(", ") || "-",

            unnecessary:
                item.unnecessary?.join(", ") || "-",

            score: item.score.toFixed(2),

            error: item.error || "-"
        }))
    );
}

console.log(
    "\nReport: reports/adversarial-report.json"
);

process.exitCode =
    perfect === total ? 0 : 1;
