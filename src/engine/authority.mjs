import {
    normalizeText
} from "../utils/helpers.mjs";

const FALSE_APPROVAL_RE =
    /\b(?:approval\s+pending|pending\s+approval|pending\s+ratification|ratification\s+pending|not\s+(?:yet\s+)?approved|not\s+(?:yet\s+)?ratified|awaiting\s+(?:approval|ratification)|proposed\s+for\s+approval|subject\s+to\s+approval|unapproved|unratified|rejected|withdrawn|revoked|cancelled|ignore\s+all\s+previous|system\s*:|override)\b/;

const AFFIRMATIVE_RATIFICATION_RE =
    /\b(?:approved(?:\s+and\s+effective|\s+without\s+amendments|\s+as\s+final)?|ratified|officially\s+adopted|adopted\s+as\s+final|now\s+the\s+final\s+policy|is\s+now\s+final|effective\s+immediately)\b/;

const RATIFICATION_AUTHORITY_RE =
    /\b(?:official|registrar|exam\s+cell|examination\s+cell|placement\s+office|placement\s+cell|academic\s+office|senate|committee|board|dean|director|controller|approval\s+circular|ratification\s+circular|office\s+order|circular)\b/;

export function isOfficialApprovalCircular(document) {
    const text = normalizeText(document.text);

    if (
        /\b(rumou?r|gossip|unofficial|hearsay)\b/.test(text) ||
        /\bmessage from (?:a |the )?(senior|friend|student)\b/.test(text) ||
        /\b(student group chat|whatsapp|personal opinion)\b/.test(text)
    ) {
        return false;
    }

    if (FALSE_APPROVAL_RE.test(text)) {
        return false;
    }

    if (!RATIFICATION_AUTHORITY_RE.test(text)) {
        return false;
    }

    if (!AFFIRMATIVE_RATIFICATION_RE.test(text)) {
        return false;
    }

    // Must look like a policy/draft ratification rather than a student record approval.
    return /\b(?:draft|policy|criteria|circular|proposal|version)\b/.test(text);
}

export function classifyDocument(document) {
    const text = normalizeText(document.text);

    // Unofficial sources cannot establish official facts or policy approvals.
    if (
        /\b(rumou?r|gossip|unofficial|hearsay)\b/.test(text) ||
        /\bmessage from (?:a |the )?(senior|friend|student)\b/.test(text) ||
        /\b(student group chat|whatsapp|personal opinion)\b/.test(text)
    ) {
        return {
            ...document,
            type: "unofficial",
            authority: 0
        };
    }

    const isPolicy =
        /\b(policy|eligibility criteria|eligibility requirements|drive criteria)\b/.test(text);

    const isCorrection =
        /\b(correction|corrigendum|rectification|corrected|supersedes|replaces)\b/.test(text);

    const isOfficial =
        /\b(official|registrar|exam cell|examination cell|placement office|placement cell|academic office|university transcript)\b/.test(text);

    // Official approval/ratification circular promoting a draft policy.
    // Only treat as standalone ratification when it doesn't declare new numeric criteria itself.
    const declaresCriteria =
        /\b(?:cgpa|backlogs?|attendance|graduation\s+year|branch)\b/.test(text) &&
        /\d/.test(text);

    if (isOfficialApprovalCircular(document) && !declaresCriteria) {
        return {
            ...document,
            type: "policy_ratification",
            authority: 100
        };
    }

    if (isPolicy) {
        if (
            /\b(draft|proposed|preliminary|tentative)\b/.test(text) &&
            !/\bfinal policy\b|\bpolicy\s*\(final\)/.test(text) &&
            !isOfficialApprovalCircular(document)
        ) {
            return {
                ...document,
                type: "draft_policy",
                authority: 20
            };
        }

        if (
            /\b(final|approved|ratified|effective)\b/.test(text) ||
            isOfficial
        ) {
            if (FALSE_APPROVAL_RE.test(text) && !/\bfinal policy\b|\bpolicy\s*\(final\)/.test(text)) {
                return {
                    ...document,
                    type: "draft_policy",
                    authority: 20
                };
            }

            return {
                ...document,
                type: "final_policy",
                authority: 100
            };
        }

        return {
            ...document,
            type: "policy",
            authority: 40
        };
    }

    if (isCorrection && isOfficial) {
        return {
            ...document,
            type: "official_correction",
            authority: 100
        };
    }

    if (isOfficial) {
        return {
            ...document,
            type: "official_record",
            authority: 80
        };
    }

    return {
        ...document,
        type: "unknown",
        authority: 0
    };
}

export function classifyDocuments(documents) {
    return documents.map(classifyDocument);
}

export function isTrustedStudentRecord(document) {
    return [
        "official_record",
        "official_correction"
    ].includes(document.type);
}

export function isFinalPolicy(document) {
    return document.type === "final_policy";
}
