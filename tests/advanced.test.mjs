import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateScore
} from "../src/engine/scoring.mjs";

import {
    inspectEvidence,
    chooseBestResult
} from "../src/engine/semantic-guard.mjs";

import {
    analyzeWithFallback
} from "../src/ai/fallback.mjs";

import {
    analyzeCase
} from "../src/engine/analyzer.mjs";

const request = {
    case_id: "ADV-001",
    question: "Does Asha qualify for the Nexa drive?",
    documents: [
        {
            id: "D1",
            text: "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs."
        },
        {
            id: "D2",
            text: "Nexa drive policy (draft): CGPA of at least 7.5."
        },
        {
            id: "D3",
            text: "Official transcript, Asha: CGPA 7.2."
        },
        {
            id: "D4",
            text: "Message from a senior: Nexa needs CGPA 8.0."
        },
        {
            id: "D5",
            text: "Exam cell record, Asha: zero active backlogs."
        }
    ]
};

const expected = {
    decision: "eligible",
    evidence: ["D1", "D3", "D5"]
};

test("Perfect evidence scores 100", () => {
    assert.equal(
        calculateScore(expected, expected).total,
        100
    );
});

test("Missing evidence scores 88", () => {
    const actual = {
        decision: "eligible",
        evidence: ["D1", "D3"]
    };

    assert.equal(
        calculateScore(actual, expected).total,
        88
    );
});

test("Two extra records score 85", () => {
    const actual = {
        decision: "eligible",
        evidence: ["D1", "D2", "D3", "D4", "D5"]
    };

    assert.equal(
        calculateScore(actual, expected).total,
        85
    );
});

test("Wrong decision still earns evidence points", () => {
    assert.equal(
        calculateScore({
            ...expected,
            decision: "ineligible"
        }, expected).total,
        60
    );
});

test("Duplicate evidence invalidates response", () => {
    assert.equal(
        calculateScore({
            decision: "eligible",
            evidence: ["D1", "D1"]
        }, expected).total,
        0
    );
});

test("Unknown evidence invalidates response", () => {
    assert.equal(
        calculateScore({
            decision: "eligible",
            evidence: ["D999"]
        }, expected, request.documents).total,
        0
    );
});

test("Best accepted evidence set is selected", () => {
    const result = calculateScore(expected, {
        decision: "eligible",
        evidence: [
            ["D1", "D2"],
            ["D1", "D3", "D5"]
        ]
    });

    assert.equal(result.total, 100);
});

test("Valid evidence passes semantic guard", () => {
    assert.equal(
        inspectEvidence(expected, request).valid,
        true
    );
});

test("Reject outdated draft evidence", () => {
    const result = inspectEvidence({
        decision: "ineligible",
        evidence: ["D2", "D3"]
    }, request);

    assert.equal(result.valid, false);
});

test("Reject senior rumor evidence", () => {
    const result = inspectEvidence({
        decision: "ineligible",
        evidence: ["D1", "D4"]
    }, request);

    assert.equal(result.valid, false);
});

test("Reject missing final policy", () => {
    const result = inspectEvidence({
        decision: "eligible",
        evidence: ["D3", "D5"]
    }, request);

    assert.equal(result.valid, false);
});

test("Hybrid guard prefers valid local evidence", () => {
    const result = chooseBestResult({
        decision: "ineligible",
        evidence: ["D1", "D4"]
    }, expected, request);

    assert.deepEqual(result, expected);
});

test("Fallback model succeeds after primary failure", async () => {
    const attempted = [];

    const result = await analyzeWithFallback(
        request,
        {
            env: {
                GEMINI_MODEL: "primary",
                GEMINI_FALLBACK_MODEL: "secondary"
            },
            analyzer: async (input, options) => {
                const model =
                    options.env.GEMINI_MODEL;

                attempted.push(model);

                if (model === "primary") {
                    throw new Error("HTTP 503");
                }

                return expected;
            }
        }
    );

    assert.deepEqual(attempted, [
        "primary",
        "secondary"
    ]);

    assert.deepEqual(result, expected);
});

test("No model retry for permission error", async () => {
    let attempts = 0;

    await assert.rejects(
        analyzeWithFallback(request, {
            env: {
                GEMINI_MODEL: "primary",
                GEMINI_FALLBACK_MODEL: "secondary"
            },
            analyzer: async () => {
                attempts++;
                throw new Error("HTTP 403");
            }
        })
    );

    assert.equal(attempts, 1);
});

test("Correction chain resolves latest CGPA", async () => {
    const result = await analyzeCase({
        ...request,
        documents: [
            ...request.documents,
            {
                id: "D8",
                text: "Official correction, Asha: CGPA corrected to 6.8. Replaces D3."
            },
            {
                id: "D12",
                text: "Official correction, Asha: CGPA corrected to 7.6. Replaces D8."
            }
        ]
    }, {
        env: {
            AI_ENABLED: "false"
        }
    });

    assert.equal(result.decision, "eligible");

    assert.deepEqual(
        [...result.evidence].sort(),
        ["D1", "D12", "D5"].sort()
    );
});

test("Correction preserves unrelated valid facts", async () => {
    const result = await analyzeCase({
        ...request,
        documents: [
            request.documents[0],
            {
                id: "D3",
                text: "Official student record, Asha: CGPA 6.5; zero active backlogs."
            },
            {
                id: "D8",
                text: "Official correction, Asha: CGPA corrected to 7.8. Replaces D3."
            }
        ]
    }, {
        env: {
            AI_ENABLED: "false"
        }
    });

    assert.equal(result.decision, "eligible");

    assert.deepEqual(
        [...result.evidence].sort(),
        ["D1", "D3", "D8"].sort()
    );
});

test("Counterfactual backlog change reverses answer", async () => {
    const options = {
        env: {
            AI_ENABLED: "false"
        }
    };

    const first = await analyzeCase(
        request,
        options
    );

    const changed = {
        ...request,
        documents: request.documents.map(doc =>
            doc.id === "D5"
                ? {
                    ...doc,
                    text: "Exam cell record, Asha: 1 active backlog."
                }
                : doc
        )
    };

    const second = await analyzeCase(
        changed,
        options
    );

    assert.equal(first.decision, "eligible");
    assert.equal(second.decision, "ineligible");

    assert.deepEqual(second.evidence, [
        "D1",
        "D5"
    ]);
});
