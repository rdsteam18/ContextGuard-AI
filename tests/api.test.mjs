
import test from "node:test";
import assert from "node:assert/strict";

import {
    handler
} from "../netlify/functions/context-war.mjs";

import {
    validateRequest,
    validateResponse
} from "../src/engine/validator.mjs";

const sample = {
    case_id: "CW-001",
    question: "Does Asha qualify for Nexa?",
    documents: [
        {
            id: "D1",
            text: "Nexa policy (final): CGPA at least 7.0."
        },
        {
            id: "D2",
            text: "Official transcript, Asha: CGPA 7.2."
        }
    ]
};

function post(payload) {
    return handler({
        httpMethod: "POST",
        body: JSON.stringify(payload)
    });
}

test("Accept valid request", () => {
    assert.deepEqual(validateRequest(sample), sample);
});

test("Reject missing case ID", () => {
    assert.throws(() => validateRequest({
        ...sample,
        case_id: ""
    }));
});

test("Reject missing question", () => {
    assert.throws(() => validateRequest({
        ...sample,
        question: ""
    }));
});

test("Reject empty documents", () => {
    assert.throws(() => validateRequest({
        ...sample,
        documents: []
    }));
});

test("Accept exactly 30 documents", () => {
    const documents = Array.from(
        { length: 30 },
        (_, i) => ({
            id: `D${i + 1}`,
            text: `Record ${i + 1}`
        })
    );

    assert.equal(validateRequest({
        ...sample,
        documents
    }).documents.length, 30);
});

test("Reject more than 30 documents", () => {
    const documents = Array.from(
        { length: 31 },
        (_, i) => ({
            id: `D${i + 1}`,
            text: `Record ${i + 1}`
        })
    );

    assert.throws(() => validateRequest({
        ...sample,
        documents
    }));
});

test("Reject duplicate document IDs", () => {
    assert.throws(() => validateRequest({
        ...sample,
        documents: [
            sample.documents[0],
            sample.documents[0]
        ]
    }));
});

test("Reject invalid decision", () => {
    assert.throws(() => validateResponse({
        decision: "unknown",
        evidence: ["D1"]
    }, sample));
});

test("Reject unknown evidence ID", () => {
    assert.throws(() => validateResponse({
        decision: "eligible",
        evidence: ["D999"]
    }, sample));
});

test("Reject duplicate evidence IDs", () => {
    assert.throws(() => validateResponse({
        decision: "eligible",
        evidence: ["D1", "D1"]
    }, sample));
});

test("Reject empty evidence", () => {
    assert.throws(() => validateResponse({
        decision: "eligible",
        evidence: []
    }, sample));
});

test("Reject more than five evidence IDs", () => {
    assert.throws(() => validateResponse({
        decision: "eligible",
        evidence: [
            "D1", "D2", "D3",
            "D4", "D5", "D6"
        ]
    }, sample));
});

test("Return strict response schema", () => {
    const response = validateResponse({
        decision: "eligible",
        evidence: ["D1", "D2"],
        extra: "ignored"
    }, sample);

    assert.deepEqual(response, {
        case_id: "CW-001",
        decision: "eligible",
        evidence: ["D1", "D2"]
    });
});

test("POST endpoint returns valid JSON", async () => {
    const response = await post(sample);

    assert.equal(response.statusCode, 200);

    const body = JSON.parse(response.body);

    assert.equal(body.case_id, "CW-001");
    validateResponse(body, sample);
});

test("GET method is rejected", async () => {
    const response = await handler({
        httpMethod: "GET"
    });

    assert.equal(response.statusCode, 405);
});

test("Malformed JSON returns 400", async () => {
    const response = await handler({
        httpMethod: "POST",
        body: "{invalid"
    });

    assert.equal(response.statusCode, 400);
});

test("Empty request returns 400", async () => {
    const response = await post({});

    assert.equal(response.statusCode, 400);
});

test("OPTIONS supports CORS", async () => {
    const response = await handler({
        httpMethod: "OPTIONS"
    });

    assert.equal(response.statusCode, 204);
});
