import test from "node:test";
import assert from "node:assert/strict";

import {
    optimizeEvidence
} from "../src/utils/evidence-optimizer.mjs";

const documents = Array.from(
    { length: 30 },
    (_, i) => ({
        id: `D${i + 1}`,
        text: `Record ${i + 1}`
    })
);

function optimize(decision, requirements) {
    return optimizeEvidence({
        decision,
        policyIds: ["D1"],
        requirements,
        documents
    });
}

test("Eligible requires every condition", () => {
    assert.deepEqual(
        optimize("eligible", [
            { status: "pass", proofs: [["D3"]] },
            { status: "pass", proofs: [["D5"]] }
        ]),
        ["D1", "D3", "D5"]
    );
});

test("One disqualifier is sufficient", () => {
    assert.deepEqual(
        optimize("ineligible", [
            { status: "fail", proofs: [["D3"]] },
            { status: "missing", proofs: [] }
        ]),
        ["D1", "D3"]
    );
});

test("Chooses smaller disqualifier proof", () => {
    assert.deepEqual(
        optimize("ineligible", [
            {
                status: "fail",
                proofs: [["D3", "D4"]]
            },
            {
                status: "fail",
                proofs: [["D5"]]
            }
        ]),
        ["D1", "D5"]
    );
});

test("Shared proof is cited once", () => {
    assert.deepEqual(
        optimize("eligible", [
            {
                status: "pass",
                proofs: [["D3"], ["D4"]]
            },
            {
                status: "pass",
                proofs: [["D4"]]
            }
        ]),
        ["D1", "D4"]
    );
});

test("Missing evidence cites policy alone", () => {
    assert.deepEqual(
        optimize("insufficient_info", [
            {
                status: "missing",
                proofs: []
            }
        ]),
        ["D1"]
    );
});

test("Pending notice is included", () => {
    assert.deepEqual(
        optimize("insufficient_info", [
            {
                status: "missing",
                proofs: [["D7"]]
            }
        ]),
        ["D1", "D7"]
    );
});

test("Both conflicting records are included", () => {
    assert.deepEqual(
        optimize("insufficient_info", [
            {
                status: "conflict",
                proofs: [["D3", "D5"]]
            }
        ]),
        ["D1", "D3", "D5"]
    );
});

test("Unknown evidence is rejected", () => {
    assert.equal(
        optimize("eligible", [
            {
                status: "pass",
                proofs: [["D999"]]
            }
        ]),
        null
    );
});

test("Evidence limit is respected", () => {
    assert.equal(
        optimize("eligible",
            [2, 3, 4, 5, 6].map(id => ({
                status: "pass",
                proofs: [[`D${id}`]]
            }))
        ),
        null
    );
});

test("Eligible cannot hide missing evidence", () => {
    assert.equal(
        optimize("eligible", [
            {
                status: "pass",
                proofs: [["D3"]]
            },
            {
                status: "missing",
                proofs: []
            }
        ]),
        null
    );
});

test("Insufficient cannot hide proven failure", () => {
    assert.equal(
        optimize("insufficient_info", [
            {
                status: "fail",
                proofs: [["D3"]]
            },
            {
                status: "missing",
                proofs: []
            }
        ]),
        null
    );
});

test("Empty proof cannot establish eligibility", () => {
    assert.equal(
        optimize("eligible", [
            {
                status: "pass",
                proofs: [[]]
            }
        ]),
        null
    );
});

test("Duplicate evidence is removed", () => {
    assert.deepEqual(
        optimize("eligible", [
            {
                status: "pass",
                proofs: [["D3", "D3"]]
            }
        ]),
        ["D1", "D3"]
    );
});

test("Finds globally minimal shared evidence", () => {
    assert.deepEqual(
        optimize("eligible", [
            {
                status: "pass",
                proofs: [["D2"], ["D8"]]
            },
            {
                status: "pass",
                proofs: [["D3"], ["D8"]]
            },
            {
                status: "pass",
                proofs: [["D4"], ["D8"]]
            }
        ]),
        ["D1", "D8"]
    );
});

test("Single record cannot prove a conflict", () => {
    assert.equal(
        optimize("insufficient_info", [
            {
                status: "conflict",
                proofs: [["D3"]]
            }
        ]),
        null
    );
});
