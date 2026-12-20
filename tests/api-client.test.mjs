import test from "node:test";
import assert from "node:assert/strict";

import {
    validateRequest,
    validateApiResponse,
    analyzeRequest
} from "../assets/js/api-client.mjs";

const payload = {
    case_id: "TEST-001",
    question: "Does Asha qualify for Nexa?",
    documents: [
        { id: "D1", text: "Final policy." },
        { id: "D2", text: "Official student record." }
    ]
};

const validResult = {
    case_id: "TEST-001",
    decision: "eligible",
    evidence: ["D1", "D2"]
};

function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json"
        }
    });
}

test("Valid request is accepted", () => {
    assert.equal(validateRequest(payload), true);
});

test("Empty question is rejected", () => {
    assert.throws(() =>
        validateRequest({
            ...payload,
            question: ""
        })
    );
});

test("Empty document array is rejected", () => {
    assert.throws(() =>
        validateRequest({
            ...payload,
            documents: []
        })
    );
});

test("Duplicate IDs are rejected", () => {
    assert.throws(() =>
        validateRequest({
            ...payload,
            documents: [
                payload.documents[0],
                payload.documents[0]
            ]
        })
    );
});

test("31 documents are rejected", () => {
    assert.throws(() =>
        validateRequest({
            ...payload,
            documents: Array.from(
                { length: 31 },
                (_, i) => ({
                    id: `D${i}`,
                    text: "Record"
                })
            )
        })
    );
});

test("Valid API response is accepted", () => {
    assert.deepEqual(
        validateApiResponse(validResult, payload),
        validResult
    );
});

test("Wrong case ID is rejected", () => {
    assert.throws(() =>
        validateApiResponse({
            ...validResult,
            case_id: "WRONG"
        }, payload)
    );
});

test("Unknown decision is rejected", () => {
    assert.throws(() =>
        validateApiResponse({
            ...validResult,
            decision: "maybe"
        }, payload)
    );
});

test("Unknown evidence ID is rejected", () => {
    assert.throws(() =>
        validateApiResponse({
            ...validResult,
            evidence: ["D999"]
        }, payload)
    );
});

test("Duplicate evidence is rejected", () => {
    assert.throws(() =>
        validateApiResponse({
            ...validResult,
            evidence: ["D1", "D1"]
        }, payload)
    );
});

test("Empty evidence is rejected", () => {
    assert.throws(() =>
        validateApiResponse({
            ...validResult,
            evidence: []
        }, payload)
    );
});

test("More than five citations rejected", () => {
    assert.throws(() =>
        validateApiResponse({
            ...validResult,
            evidence: [
                "D1", "D2", "D3",
                "D4", "D5", "D6"
            ]
        }, payload)
    );
});

test("Successful POST request", async () => {
    const result = await analyzeRequest(payload, {
        fetchImpl: async (url, options) => {
            assert.equal(url, "/api/context-war");
            assert.equal(options.method, "POST");

            assert.deepEqual(
                JSON.parse(options.body),
                payload
            );

            return jsonResponse(validResult);
        }
    });

    assert.deepEqual(result, validResult);
});

test("HTTP 400 handled", async () => {
    await assert.rejects(
        analyzeRequest(payload, {
            fetchImpl: async () =>
                jsonResponse({}, 400)
        }),
        error =>
            error.code === "HTTP_ERROR" &&
            error.status === 400
    );
});

test("HTTP 429 handled", async () => {
    await assert.rejects(
        analyzeRequest(payload, {
            fetchImpl: async () =>
                jsonResponse({}, 429)
        }),
        error => error.status === 429
    );
});

test("HTTP 503 handled", async () => {
    await assert.rejects(
        analyzeRequest(payload, {
            fetchImpl: async () =>
                jsonResponse({}, 503)
        }),
        error => error.status === 503
    );
});

test("Invalid JSON handled", async () => {
    await assert.rejects(
        analyzeRequest(payload, {
            fetchImpl: async () =>
                new Response("<html>Error</html>")
        }),
        error => error.code === "INVALID_JSON"
    );
});

test("Network failure handled", async () => {
    await assert.rejects(
        analyzeRequest(payload, {
            fetchImpl: async () => {
                throw new TypeError("fetch failed");
            }
        }),
        error => error.code === "NETWORK_ERROR"
    );
});

test("Request timeout handled", async () => {
    await assert.rejects(
        analyzeRequest(payload, {
            timeout: 20,
            fetchImpl: async (url, { signal }) =>
                new Promise((resolve, reject) => {
                    signal.addEventListener(
                        "abort",
                        () => reject(
                            new Error("Aborted")
                        ),
                        { once: true }
                    );
                })
        }),
        error => error.code === "TIMEOUT"
    );
});

test("User cancellation handled", async () => {
    const controller = new AbortController();

    const pending = analyzeRequest(payload, {
        signal: controller.signal,
        fetchImpl: async (url, { signal }) =>
            new Promise((resolve, reject) => {
                signal.addEventListener(
                    "abort",
                    () => reject(new Error("Aborted")),
                    { once: true }
                );
            })
    });

    controller.abort();

    await assert.rejects(
        pending,
        error => error.code === "CANCELLED"
    );
});
