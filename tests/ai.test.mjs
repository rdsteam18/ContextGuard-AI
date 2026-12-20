
import test from "node:test";
import assert from "node:assert/strict";

import {
    analyzeWithGemini,
    isAIEnabled
} from "../src/ai/gemini.mjs";

import {
    analyzeCase
} from "../src/engine/analyzer.mjs";

const env = {
    GEMINI_API_KEY: "test-key",
    GEMINI_MODEL: "gemini-2.5-flash",
    AI_ENABLED: "true",
    AI_MODE: "always"
};

const request = {
    case_id: "AI-TEST",
    question: "Does Asha qualify for the Nexa drive?",
    documents: [
        {
            id: "D1",
            text: "Nexa drive policy (final): CGPA of at least 7.0."
        },
        {
            id: "D2",
            text: "Official transcript, Asha: CGPA 7.5."
        }
    ]
};

const expected = {
    decision: "eligible",
    evidence: ["D1", "D2"]
};

function mockFetch(output) {
    return async () => ({
        ok: true,
        json: async () => ({
            candidates: [
                {
                    finishReason: "STOP",
                    content: {
                        parts: [
                            {
                                text: typeof output === "string"
                                    ? output
                                    : JSON.stringify(output)
                            }
                        ]
                    }
                }
            ]
        })
    });
}

test("AI enabled with API key", () => {
    assert.equal(isAIEnabled(env), true);
});

test("AI disabled without API key", () => {
    assert.equal(isAIEnabled({}), false);
});

test("AI explicitly disabled", () => {
    assert.equal(
        isAIEnabled({
            ...env,
            AI_ENABLED: "false"
        }),
        false
    );
});

test("Gemini returns valid structured response", async () => {
    const result = await analyzeWithGemini(request, {
        env,
        fetchImpl: mockFetch(expected)
    });

    assert.deepEqual(result, expected);
});

test("Reject hallucinated evidence ID", async () => {
    await assert.rejects(
        analyzeWithGemini(request, {
            env,
            fetchImpl: mockFetch({
                decision: "eligible",
                evidence: ["D999"]
            })
        })
    );
});

test("Reject duplicate evidence", async () => {
    await assert.rejects(
        analyzeWithGemini(request, {
            env,
            fetchImpl: mockFetch({
                decision: "eligible",
                evidence: ["D1", "D1"]
            })
        })
    );
});

test("Reject invalid JSON", async () => {
    await assert.rejects(
        analyzeWithGemini(request, {
            env,
            fetchImpl: mockFetch("Invalid output")
        })
    );
});

test("Reject invalid decision", async () => {
    await assert.rejects(
        analyzeWithGemini(request, {
            env,
            fetchImpl: mockFetch({
                decision: "maybe",
                evidence: ["D1"]
            })
        })
    );
});

test("Handle API rate limit", async () => {
    await assert.rejects(
        analyzeWithGemini(request, {
            env,
            fetchImpl: async () => ({
                ok: false,
                status: 429
            })
        })
    );
});

test("Hybrid engine accepts valid AI result", async () => {
    const result = await analyzeCase(request, {
        env,
        aiAnalyzer: async () => expected
    });

    assert.deepEqual(result, expected);
});

test("Hybrid engine falls back on AI failure", async () => {
    const result = await analyzeCase(request, {
        env,
        aiAnalyzer: async () => {
            throw new Error("Network failure");
        }
    });

    assert.deepEqual(result, expected);
});

test("Hybrid engine rejects invalid AI evidence", async () => {
    const result = await analyzeCase(request, {
        env,
        aiAnalyzer: async () => ({
            decision: "eligible",
            evidence: ["D999"]
        })
    });

    assert.deepEqual(result, expected);
});

test("Local engine works without API key", async () => {
    const result = await analyzeCase(request, {
        env: {
            AI_ENABLED: "false"
        }
    });

    assert.deepEqual(result, expected);
});

test("Reject empty AI evidence", async () => {
    await assert.rejects(
        analyzeWithGemini(request, {
            env,
            fetchImpl: mockFetch({
                decision: "eligible",
                evidence: []
            })
        })
    );
});
