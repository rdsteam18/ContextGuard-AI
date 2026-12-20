
import test from "node:test";
import assert from "node:assert/strict";

import {
    minimalEvidence,
    disqualifierEvidence,
    conflictEvidence,
    missingEvidence
} from "../src/engine/evidence.mjs";

test("Select minimum evidence for eligibility", () => {
    assert.deepEqual(
        minimalEvidence("D1", [
            { evidence: ["D3"] },
            { evidence: ["D5"] }
        ]),
        ["D1", "D3", "D5"]
    );
});

test("Reuse document proving multiple requirements", () => {
    assert.deepEqual(
        minimalEvidence("D1", [
            { evidence: ["D3", "D8"] },
            { evidence: ["D5", "D8"] }
        ]),
        ["D1", "D8"]
    );
});

test("Only one disqualifier is necessary", () => {
    const result = disqualifierEvidence("D1", [
        { evidence: ["D3"] },
        { evidence: ["D5"] }
    ]);

    assert.equal(result.length, 2);
    assert.ok(result.includes("D1"));
});

test("Conflict cites both records", () => {
    assert.deepEqual(
        conflictEvidence("D1", {
            evidence: ["D3", "D8"]
        }),
        ["D1", "D3", "D8"]
    );
});

test("Missing record without notice cites policy", () => {
    assert.deepEqual(
        missingEvidence("D1", [
            { evidence: [] }
        ]),
        ["D1"]
    );
});

test("Pending notice is included", () => {
    assert.deepEqual(
        missingEvidence("D1", [
            { evidence: ["D7"] }
        ]),
        ["D1", "D7"]
    );
});

test("Never exceed five evidence IDs", () => {
    assert.equal(
        minimalEvidence("D1", [
            { evidence: ["D2"] },
            { evidence: ["D3"] },
            { evidence: ["D4"] },
            { evidence: ["D5"] },
            { evidence: ["D6"] }
        ]),
        null
    );
});

test("Evidence contains no duplicate IDs", () => {
    assert.deepEqual(
        minimalEvidence("D1", [
            { evidence: ["D3"] },
            { evidence: ["D3"] },
            { evidence: ["D3"] }
        ]),
        ["D1", "D3"]
    );
});
