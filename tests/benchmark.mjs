import fs from "node:fs/promises";

import {
    calculateScore
} from "../src/engine/scoring.mjs";

const endpoint =
    process.argv[2] ||
    "http://localhost:8888/api/context-war";

const cases = JSON.parse(
    await fs.readFile(
        "data/demo-cases.json",
        "utf8"
    )
);

const results = [];

for (const item of cases) {
    const startedAt = Date.now();

    const {
        expected,
        ...payload
    } = item;

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(30000)
        });

        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status}`
            );
        }

        const actual = await response.json();

        if (actual.case_id !== payload.case_id) {
            throw new Error("Case ID mismatch");
        }

        const score = calculateScore(
            actual,
            expected,
            payload.documents
        );

        results.push({
            case: payload.case_id,
            decision: actual.decision,
            evidence: actual.evidence.join(", "),
            score: Number(score.total.toFixed(2)),
            latency: Date.now() - startedAt
        });

    } catch (error) {
        results.push({
            case: payload.case_id,
            decision: "ERROR",
            evidence: "-",
            score: 0,
            latency: Date.now() - startedAt
        });

        console.error(
            payload.case_id,
            error.message
        );
    }
}

console.table(results);

const average = results.reduce(
    (sum, item) => sum + item.score,
    0
) / results.length;

console.log(
    `Average score: ${average.toFixed(2)}/100`
);

if (average < 100) {
    process.exitCode = 1;
}
