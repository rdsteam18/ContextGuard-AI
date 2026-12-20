
import test from "node:test";
import assert from "node:assert/strict";

import {
    analyzeCase
} from "../src/engine/analyzer.mjs";

import {
    classifyDocument
} from "../src/engine/authority.mjs";

import {
    parseRequirements
} from "../src/engine/policy.mjs";

const policy = {
    id: "D1",
    text: "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs."
};

const transcript = {
    id: "D3",
    text: "Official transcript, Asha: CGPA 7.2."
};

const backlogs = {
    id: "D5",
    text: "Exam cell record, Asha: no active backlogs."
};

const draft = {
    id: "D2",
    text: "Nexa drive policy (draft): CGPA of at least 7.5."
};

const rumor = {
    id: "D4",
    text: "Message from a senior: Nexa now needs a CGPA of 8.0."
};

function createCase(documents) {
    return {
        case_id: "TEST-001",
        question: "Does Asha qualify for the Nexa drive?",
        documents
    };
}

async function verify(documents, decision, evidence) {
    const result = await analyzeCase(
        createCase(documents)
    );

    assert.equal(result.decision, decision);

    assert.deepEqual(
        [...result.evidence].sort(),
        [...evidence].sort()
    );
}

test("Official hackathon demo", async () => {
    await verify(
        [policy, draft, transcript, rumor, backlogs],
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("Final policy overrides draft", async () => {
    await verify(
        [draft, policy, transcript, backlogs],
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("Ignore senior rumor", async () => {
    await verify(
        [policy, rumor, transcript, backlogs],
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("CGPA below threshold", async () => {
    await verify(
        [
            policy,
            {
                ...transcript,
                text: "Official transcript, Asha: CGPA 6.8."
            },
            backlogs
        ],
        "ineligible",
        ["D1", "D3"]
    );
});

test("CGPA exactly at threshold", async () => {
    await verify(
        [
            policy,
            {
                ...transcript,
                text: "Official transcript, Asha: CGPA 7.0."
            },
            backlogs
        ],
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("Active backlog disqualifies student", async () => {
    await verify(
        [
            policy,
            transcript,
            {
                ...backlogs,
                text: "Exam cell record, Asha: 1 active backlog."
            }
        ],
        "ineligible",
        ["D1", "D5"]
    );
});

test("Missing CGPA record", async () => {
    await verify(
        [policy, backlogs],
        "insufficient_info",
        ["D1"]
    );
});

test("Missing backlog record", async () => {
    await verify(
        [policy, transcript],
        "insufficient_info",
        ["D1"]
    );
});

test("Pending backlog verification", async () => {
    await verify(
        [
            policy,
            transcript,
            {
                id: "D8",
                text: "Exam cell notice: Asha's active backlog verification is pending."
            }
        ],
        "insufficient_info",
        ["D1", "D8"]
    );
});

test("Equal authority CGPA conflict", async () => {
    await verify(
        [
            policy,
            transcript,
            backlogs,
            {
                id: "D8",
                text: "Official transcript, Asha: CGPA 6.5."
            }
        ],
        "insufficient_info",
        ["D1", "D3", "D8"]
    );
});

test("Official correction reverses eligibility", async () => {
    await verify(
        [
            policy,
            transcript,
            backlogs,
            {
                id: "D8",
                text: "Official correction, Asha: CGPA corrected to 6.8."
            }
        ],
        "ineligible",
        ["D1", "D8"]
    );
});

test("Correction makes student eligible", async () => {
    await verify(
        [
            policy,
            {
                ...transcript,
                text: "Official transcript, Asha: CGPA 6.5."
            },
            backlogs,
            {
                id: "D8",
                text: "Official correction, Asha: CGPA corrected to 7.8."
            }
        ],
        "eligible",
        ["D1", "D5", "D8"]
    );
});

test("Correction from old value to new value", async () => {
    await verify(
        [
            policy,
            transcript,
            backlogs,
            {
                id: "D8",
                text: "Official correction, Asha: CGPA changed from 7.2 to 6.9."
            }
        ],
        "ineligible",
        ["D1", "D8"]
    );
});

test("Ignore another student's transcript", async () => {
    await verify(
        [
            policy,
            transcript,
            backlogs,
            {
                id: "D9",
                text: "Official transcript, Rahul: CGPA 4.2."
            }
        ],
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("Ignore another company's policy", async () => {
    await verify(
        [
            {
                id: "D9",
                text: "Infosys drive policy (final): CGPA of at least 9.0."
            },
            policy,
            transcript,
            backlogs
        ],
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("Proven disqualifier overrides missing evidence", async () => {
    await verify(
        [
            policy,
            {
                ...transcript,
                text: "Official transcript, Asha: CGPA 6.0."
            }
        ],
        "ineligible",
        ["D1", "D3"]
    );
});

test("Disqualifier overrides unrelated conflict", async () => {
    await verify(
        [
            policy,
            transcript,
            {
                id: "D8",
                text: "Official transcript, Asha: CGPA 6.5."
            },
            {
                id: "D9",
                text: "Exam cell record, Asha: 2 active backlogs."
            }
        ],
        "ineligible",
        ["D1", "D9"]
    );
});

test("Single record proves multiple requirements", async () => {
    await verify(
        [
            policy,
            {
                id: "D10",
                text: "Official student record, Asha: CGPA 7.8; zero active backlogs."
            }
        ],
        "eligible",
        ["D1", "D10"]
    );
});

test("Document order does not change decision", async () => {
    await verify(
        [backlogs, rumor, transcript, draft, policy],
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("Thirty-document case with distractors", async () => {
    const documents = [
        policy,
        draft,
        transcript,
        rumor,
        backlogs
    ];

    for (let i = 6; i <= 30; i++) {
        documents.push({
            id: `D${i}`,
            text: `Campus library announcement number ${i}.`
        });
    }

    await verify(
        documents,
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("Counterfactual CGPA change", async () => {
    await verify(
        [
            policy,
            {
                ...transcript,
                text: "Official transcript, Asha: CGPA 6.99."
            },
            backlogs
        ],
        "ineligible",
        ["D1", "D3"]
    );

    await verify(
        [
            policy,
            {
                ...transcript,
                text: "Official transcript, Asha: CGPA 7.00."
            },
            backlogs
        ],
        "eligible",
        ["D1", "D3", "D5"]
    );
});

test("Attendance requirement satisfied", async () => {
    await verify(
        [
            {
                id: "D1",
                text: "Nexa drive policy (final): minimum attendance 75%."
            },
            {
                id: "D3",
                text: "Official academic office record, Asha: attendance 82%."
            }
        ],
        "eligible",
        ["D1", "D3"]
    );
});

test("Attendance requirement failed", async () => {
    await verify(
        [
            {
                id: "D1",
                text: "Nexa drive policy (final): minimum attendance 75%."
            },
            {
                id: "D3",
                text: "Official academic office record, Asha: attendance 70%."
            }
        ],
        "ineligible",
        ["D1", "D3"]
    );
});

test("Unsupported condition is not silently ignored", async () => {
    await verify(
        [
            {
                id: "D1",
                text: "Nexa drive policy (final): CGPA of at least 7.0 and branch must be Computer Engineering."
            },
            transcript
        ],
        "insufficient_info",
        ["D1"]
    );
});

test("Classify final policy", () => {
    assert.equal(
        classifyDocument(policy).type,
        "final_policy"
    );
});

test("Classify draft policy", () => {
    assert.equal(
        classifyDocument(draft).type,
        "draft_policy"
    );
});

test("Classify unofficial message", () => {
    assert.equal(
        classifyDocument(rumor).type,
        "unofficial"
    );
});

test("Extract CGPA and backlog requirements", () => {
    const result = parseRequirements(policy.text);

    assert.deepEqual(result.requirements, [
        {
            key: "cgpa",
            operator: "gte",
            value: 7
        },
        {
            key: "backlogs",
            operator: "lte",
            value: 0
        }
    ]);
});
