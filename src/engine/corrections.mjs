
import {
    normalizeText,
    mentions,
    sortById
} from "../utils/helpers.mjs";

import {
    resolveCorrectionChains
} from "./correction-chain.mjs";

import {
    isTrustedStudentRecord
} from "./authority.mjs";

export function extractFacts(document) {
    const text = normalizeText(document.text);
    const facts = [];

    const cgpaCorrection = text.match(
        /\bcgpa\b(?:(?!\.\s)[^;]){0,60}?\b(?:corrected to|revised to|changed to|to|now)\s*(\d+(?:\.\d+)?)/
    );

    const cgpa = cgpaCorrection || text.match(
        /\bcgpa\s*(?:is|of|:|=)?\s*(\d+(?:\.\d+)?)/
    );

    if (cgpa) {
        facts.push({
            key: "cgpa",
            value: Number(cgpa[1])
        });
    }

    const backlogCorrection = text.match(
        /\b(?:active|current|pending)\s+backlogs?\b[^.;]{0,60}?\b(?:corrected to|revised to|changed to|to|now)\s*(\d+)/
    );

    const numericBacklogs = text.match(
        /\b(\d+)\s+(?:active|current|pending)\s+backlogs?\b/
    ) || text.match(
        /\b(?:active|current|pending)\s+backlogs?\s*(?:is|are|:|=)?\s*(\d+)\b/
    );

    if (backlogCorrection) {
        facts.push({
            key: "backlogs",
            value: Number(backlogCorrection[1])
        });
    } else if (numericBacklogs) {
        facts.push({
            key: "backlogs",
            value: Number(numericBacklogs[1])
        });
    } else if (
        /\b(?:zero|no)\s+(?:active|current|pending)\s+backlogs?\b/.test(text)
    ) {
        facts.push({
            key: "backlogs",
            value: 0
        });
    } else if (
        /\b(?:one|an?|has)\s+active\s+backlog\b/.test(text)
    ) {
        facts.push({
            key: "backlogs",
            value: 1
        });
    }

    const attendanceCorrection = text.match(
        /\battendance\b[^.;]{0,60}?\b(?:corrected to|revised to|changed to|to|now)\s*(\d+(?:\.\d+)?)\s*%/
    );

    const attendance = attendanceCorrection || text.match(
        /\battendance\s*(?:is|of|:|=)?\s*(\d+(?:\.\d+)?)\s*%/
    );

    if (attendance) {
        facts.push({
            key: "attendance",
            value: Number(attendance[1])
        });
    }

    // Percentage-only academic metric (never converted to CGPA).
    const percentage = text.match(
        /\b(?:percentage|aggregate|marks|overall\s+score|academic\s+score)\s*(?:is|of|:|=)?\s*(\d+(?:\.\d+)?)\s*%/
    ) || (!/\battendance\b/.test(text) && text.match(
        /\b(\d+(?:\.\d+)?)\s*%\s*(?:aggregate|percentage|marks)\b/
    ));

    if (percentage) {
        facts.push({
            key: "percentage",
            value: Number(percentage[1])
        });
    }

    const branch = text.match(
        /\bbranch\s*(?:is|:|=)?\s*([^.;\n]+)/
    );

    if (branch) {
        facts.push({
            key: "branch",
            value: normalizeText(branch[1])
        });
    }

    const gradYear = text.match(
        /\bgraduation\s+year\s*(?:is|:|=)?\s*(\d{4})\b/
    );

    if (gradYear) {
        facts.push({
            key: "graduation_year",
            value: Number(gradYear[1])
        });
    }

    if (
        /\b(?:no|not|never|zero)\s+(?:accepted\s+)?(?:other|another)\s+(?:placement\s+)?offer\b/.test(text) ||
        /\bno\s+prior\s+offer\b/.test(text)
    ) {
        facts.push({
            key: "has_other_offer",
            value: false
        });
    } else if (
        /\baccepted\s+(?:another|an?\s+other)\s+(?:placement\s+)?offer\b/.test(text)
    ) {
        facts.push({
            key: "has_other_offer",
            value: true
        });
    }

    return facts.filter(fact => {
        if (fact.key === "branch") {
            return typeof fact.value === "string" && fact.value.length > 0;
        }

        if (fact.key === "has_other_offer") {
            return typeof fact.value === "boolean";
        }

        if (!Number.isFinite(fact.value)) return false;
        if (fact.value < 0) return false;

        if (fact.key === "cgpa") {
            return fact.value <= 10;
        }

        if (fact.key === "attendance" || fact.key === "percentage") {
            return fact.value <= 100;
        }

        if (fact.key === "graduation_year") {
            return Number.isInteger(fact.value) && fact.value >= 1900 && fact.value <= 2100;
        }

        return Number.isInteger(fact.value);
    });
}

export function extractPendingFields(document) {
    const text = normalizeText(document.text);

    if (
        !/\b(pending|awaited|not available|unavailable|not verified|not yet published|withheld)\b/.test(text)
    ) {
        return [];
    }

    const fields = [];

    if (/\b(cgpa|transcript|grades?)\b/.test(text)) {
        fields.push("cgpa");
    }

    if (/\bbacklogs?\b/.test(text)) {
        fields.push("backlogs");
    }

    if (/\battendance\b/.test(text)) {
        fields.push("attendance");
    }

    return fields;
}

export function resolveStudentFacts(documents, student) {
    const normalizedStudent = normalizeText(student);

    const records = sortById(
        documents.filter(doc => {
            if (!isTrustedStudentRecord(doc) || !mentions(doc.text, student)) {
                return false;
            }

            const subject = normalizeText(doc.text).match(/,\s*([^:;]+?)\s*:/);

            if (subject && subject[1] !== normalizedStudent) {
                return false;
            }

            return true;
        })
    );
    const correctionChains =
    resolveCorrectionChains(records, student);

    const factsByKey = {};
    const pendingByKey = {};

    for (const record of records) {
        const pendingFields = extractPendingFields(record);

        for (const field of pendingFields) {
            pendingByKey[field] ??= [];
            pendingByKey[field].push(record);
        }

        for (const fact of extractFacts(record)) {
            if (pendingFields.includes(fact.key)) {
                continue;
            }

            factsByKey[fact.key] ??= [];

            factsByKey[fact.key].push({
                ...fact,
                id: record.id,
                authority: record.authority,
                correction:
                    record.type === "official_correction"
            });
        }
    }

    const resolved = {};

    for (const [key, facts] of Object.entries(factsByKey)) {
       const activeFacts = facts.filter(fact => {
    const replacements =
        correctionChains.edges.get(fact.id);

    if (!replacements) return true;

    if (
        !correctionChains.superseded.has(fact.id)
    ) {
        return true;
    }

    // Replace only the fact actually corrected.
    return !facts.some(other =>
        replacements.has(other.id) &&
        other.key === fact.key
    );
});

const corrections = activeFacts.filter(
    fact => fact.correction
);

const candidates = corrections.length
    ? corrections
    : activeFacts;

        const highestAuthority = Math.max(
            ...candidates.map(f => f.authority)
        );

        const strongest = candidates.filter(
            f => f.authority === highestAuthority
        );

        const values = [...new Set(
            strongest.map(f => f.value)
        )];

        if (values.length > 1) {
            const first = strongest[0];
            const second = strongest.find(
                f => f.value !== first.value
            );

            resolved[key] = {
                status: "conflict",
                evidence: [first.id, second.id]
            };
        } else {
            resolved[key] = {
                status: "known",
                value: values[0],
                evidence: [...new Set(
                    strongest.map(f => f.id)
                )]
            };
        }
    }

    for (const [key, records] of Object.entries(pendingByKey)) {
        if (!resolved[key]) {
            resolved[key] = {
                status: "pending",
                evidence: [records[0].id]
            };
        }
    }

    return resolved;
}
