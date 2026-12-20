import {
    normalizeText,
    mentions,
    sortById
} from "../utils/helpers.mjs";

import {
    isFinalPolicy
} from "./authority.mjs";

function matchesCompanyPolicy(doc, company) {
    if (!mentions(doc.text, company)) {
        return false;
    }

    const normalizedCompany = normalizeText(company);
    const subject = normalizeText(doc.text).match(
        /^(.+?)\s+(?:placement\s+)?(?:drive\s+)?policy\b/
    );

    if (subject && subject[1] !== normalizedCompany) {
        return false;
    }

    return true;
}

function extractReferencedIds(text, allIds) {
    const tokens = String(text).match(/\b[A-Za-z][A-Za-z0-9_-]*\d+\b/g) || [];
    const byUpper = new Map();
    for (const id of allIds) {
        byUpper.set(id.toUpperCase(), id);
    }

    const matched = [];
    for (const token of tokens) {
        const canonical = byUpper.get(token.toUpperCase());
        if (canonical && !matched.includes(canonical)) {
            matched.push(canonical);
        }
    }
    return matched;
}

function resolvesPolicySupersession(newerDoc, olderPolicy, olderRatification) {
    const text = normalizeText(newerDoc.text);
    if (!/\b(supersedes|replaces|overrides|replaces\s+ratified)\b/.test(text)) {
        return false;
    }

    const ids = [olderPolicy.id];
    if (olderRatification) ids.push(olderRatification.id);

    const referenced = extractReferencedIds(newerDoc.text, ids);
    if (referenced.length > 0) {
        return true;
    }

    // Generic "supersedes the ratified draft" phrasing without explicit ID.
    return /\b(supersedes|replaces)\s+(?:the\s+)?(?:earlier|previous|ratified|approved|draft)\b/.test(text);
}

export function resolveRatifiedPolicies(documents, company) {
    const allIds = documents.map(doc => doc.id);
    const drafts = sortById(
        documents.filter(doc =>
            (doc.type === "draft_policy" || doc.type === "policy") &&
            matchesCompanyPolicy(doc, company)
        )
    );

    const ratifications = sortById(
        documents.filter(doc => doc.type === "policy_ratification")
    );

    const promoted = [];

    for (const approval of ratifications) {
        const text = normalizeText(approval.text);
        const refs = extractReferencedIds(approval.text, allIds);

        // If the approval explicitly mentions another company's name right before "policy/draft", reject.
        const explicitTargets = drafts.filter(draft => refs.includes(draft.id));

        if (explicitTargets.length > 0) {
            for (const draft of explicitTargets) {
                promoted.push({
                    policy: draft,
                    ratification: approval
                });
            }
            continue;
        }

        // If explicit IDs were referenced, do NOT fall back to matching an unreferenced draft
        // (prevents cross-policy/cross-company leakage).
        if (refs.length > 0) {
            continue;
        }

        // No explicit ID: only allow if the approval names the target company and there is a unique draft.
        if (mentions(approval.text, company) && drafts.length === 1) {
            // Guard against "<Company> Solutions" mismatch.
            const companySub = text.match(
                new RegExp(`\\b${normalizeText(company)}\\s+([a-z]+)\\s+(?:drive|policy|draft)\\b`)
            );
            if (companySub && !["drive", "policy", "draft", "placement", "final"].includes(companySub[1])) {
                continue;
            }

            promoted.push({
                policy: drafts[0],
                ratification: approval
            });
        }
    }

    return promoted;
}

export function selectPolicy(documents, company) {
    if (!company) {
        return {
            policy: null,
            conflicts: [],
            policyEvidenceIds: [],
            ratification: null,
            relationships: []
        };
    }

    const nativeFinals = sortById(
        documents.filter(doc =>
            isFinalPolicy(doc) &&
            matchesCompanyPolicy(doc, company)
        )
    );

    const ratified = resolveRatifiedPolicies(documents, company);
    const relationships = [];

    const allCandidates = [
        ...nativeFinals.map(doc => ({
            policy: doc,
            ratification: null,
            isNativeFinal: true
        })),
        ...ratified.map(entry => ({
            policy: entry.policy,
            ratification: entry.ratification,
            isNativeFinal: false
        }))
    ];

    if (allCandidates.length === 0) {
        return {
            policy: null,
            conflicts: [],
            policyEvidenceIds: [],
            ratification: null,
            relationships
        };
    }

    // Remove candidates explicitly superseded by another candidate.
    const supersededIds = new Set();

    for (const newer of allCandidates) {
        for (const older of allCandidates) {
            if (newer.policy.id === older.policy.id) continue;

            if (resolvesPolicySupersession(newer.policy, older.policy, older.ratification)) {
                supersededIds.add(older.policy.id);
                relationships.push({
                    type: "supersession",
                    from: newer.policy.id,
                    to: older.policy.id,
                    summary: `${newer.policy.id} supersedes ${older.policy.id}`
                });
            }
        }
    }

    // If a native final policy exists alongside a ratified draft (and neither explicitly supersedes the native final),
    // native final policies take precedence when supersession wording targets drafts/ratified policies or when they differ.
    let active = allCandidates.filter(item => !supersededIds.has(item.policy.id));

    const activeNative = active.filter(item => item.isNativeFinal);
    const activeRatified = active.filter(item => !item.isNativeFinal);

    if (activeNative.length > 0 && activeRatified.length > 0) {
        // Explicit supersession already removed superseded drafts above.
        // If a remaining native final explicitly says "final" / newer policy, record precedence.
        const nativeFinalOverrides = activeNative.some(item =>
            /\b(final|updated|revised|new|supersedes|replaces|overrides)\b/.test(normalizeText(item.policy.text))
        );

        if (nativeFinalOverrides) {
            for (const old of activeRatified) {
                relationships.push({
                    type: "supersession",
                    from: activeNative[0].policy.id,
                    to: old.policy.id,
                    summary: `${activeNative[0].policy.id} supersedes ratified draft ${old.policy.id}`
                });
            }
            active = activeNative;
        }
    }

    for (const entry of active) {
        if (entry.ratification) {
            relationships.push({
                type: "ratification",
                from: entry.ratification.id,
                to: entry.policy.id,
                summary: `${entry.ratification.id} officially ratifies draft ${entry.policy.id}`
            });
        }
    }

    if (active.length > 1) {
        const identical = active.every(item =>
            normalizeText(item.policy.text) === normalizeText(active[0].policy.text)
        );

        if (!identical) {
            const first = active[0];
            const second = active[1];
            return {
                policy: first.policy,
                conflicts: [first.policy, second.policy],
                policyEvidenceIds: [first.policy.id, second.policy.id],
                ratification: first.ratification,
                relationships
            };
        }
    }

    const winner = active[0];
    const policyEvidenceIds = winner.ratification
        ? [winner.policy.id, winner.ratification.id]
        : [winner.policy.id];

    return {
        policy: winner.policy,
        conflicts: [],
        policyEvidenceIds,
        ratification: winner.ratification,
        relationships
    };
}

export function parseRequirements(policyText) {
    const text = normalizeText(policyText);
    const requirements = [];

    const strictCgpa = text.match(
        /\bcgpa\b[^.;]{0,30}?\b(?:must be\s+)?(?:greater than|strictly above|more than)\s*(\d+(?:\.\d+)?)/
    ) || text.match(/\bcgpa\s*>\s*(?!=)(\d+(?:\.\d+)?)/);

    if (strictCgpa) {
        requirements.push({
            key: "cgpa",
            operator: "gt",
            value: Number(strictCgpa[1])
        });
    } else {
        const cgpaPatterns = [
            /\bcgpa\s*(?:of\s*)?(?:at least|minimum(?: of)?|>=|not less than)\s*(\d+(?:\.\d+)?)/,
            /(?:minimum(?: required)?|at least)\s*(?:cgpa\s*(?:of|is|:)?\s*)?(\d+(?:\.\d+)?)\s*cgpa\b/,
            /\bminimum\s+cgpa\s*(?:of|is|:|=)?\s*(\d+(?:\.\d+)?)/,
            /\bcgpa\s*(?:≥)\s*(\d+(?:\.\d+)?)/,
            /\bcgpa\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(?:or above|or higher|and above)/
        ];

        for (const pattern of cgpaPatterns) {
            const match = text.match(pattern);

            if (match) {
                requirements.push({
                    key: "cgpa",
                    operator: "gte",
                    value: Number(match[1])
                });
                break;
            }
        }
    }

    if (
        /\b(?:zero|no|0)\s+(?:active|current|pending|standing)\s+backlogs?\b/.test(text) ||
        /\b(?:active|current|pending)\s+backlogs?\s*(?:must be|:|=)\s*(?:zero|0)\b/.test(text)
    ) {
        requirements.push({
            key: "backlogs",
            operator: "lte",
            value: 0
        });
    } else {
        const backlogMatch = text.match(
            /(?:at most|maximum(?: of)?|no more than|up to)\s*(\d+)\s+(?:active|current)\s+backlogs?/
        );

        if (backlogMatch) {
            requirements.push({
                key: "backlogs",
                operator: "lte",
                value: Number(backlogMatch[1])
            });
        }
    }

    const attendance = text.match(
        /(?:minimum\s+attendance\s*(?:of|is|:)?|attendance\s*(?:must be\s*)?(?:of\s*)?at least|attendance\s*>=)\s*(\d+(?:\.\d+)?)\s*%/
    );

    if (attendance) {
        requirements.push({
            key: "attendance",
            operator: "gte",
            value: Number(attendance[1])
        });
    }

    const branchMatch = text.match(
        /\bonly\s+([a-z][a-z\s&/-]{1,50}?)\s+(?:students|graduates|candidates)\s+(?:qualify|are eligible|may apply)\b/
    );

    if (branchMatch) {
        requirements.push({
            key: "branch",
            operator: "eq",
            value: normalizeText(branchMatch[1])
        });
    }

    const gradYearMatch = text.match(
        /\bgraduation\s+year\s*(?:must be|is|:|=)?\s*(\d{4})\b/
    );

    if (gradYearMatch) {
        requirements.push({
            key: "graduation_year",
            operator: "eq",
            value: Number(gradYearMatch[1])
        });
    }

    const noOtherOfferMatch = text.match(
        /\b(?:must not|cannot|may not)\s+have\s+(?:accepted\s+)?another\s+(?:placement\s+)?offer\b/
    );

    if (noOtherOfferMatch) {
        requirements.push({
            key: "has_other_offer",
            operator: "eq",
            value: false
        });
    }

    // Conservative detection of additional policy conditions.
    const unsupported = [];

    const extraConditions = [
        "branch",
        "department",
        "graduation year",
        "passing year",
        "batch",
        "semester",
        "percentage",
        "disciplinary",
        "registration",
        "certification",
        "internship",
        "experience",
        "education gap",
        "age limit",
        "offer",
        "assessment",
        "test score",
        "degree",
        "history of backlogs"
    ];

    for (const condition of extraConditions) {
        if (condition === "branch" && branchMatch) continue;
        if (condition === "graduation year" && gradYearMatch) continue;
        if (condition === "offer" && noOtherOfferMatch) continue;

        if (text.includes(condition)) {
            unsupported.push(condition);
        }
    }

    if (
        /\b(or|unless|except|waiver|exemption|either)\b/.test(text)
    ) {
        unsupported.push("conditional_policy");
    }

    if (
        /\bcgpa\b/.test(text) &&
        !requirements.some(r => r.key === "cgpa")
    ) {
        unsupported.push("unparsed_cgpa");
    }

    if (
        /\bbacklogs?\b/.test(text) &&
        !requirements.some(r => r.key === "backlogs")
    ) {
        unsupported.push("unparsed_backlogs");
    }

    if (
        /\battendance\b/.test(text) &&
        !requirements.some(r => r.key === "attendance")
    ) {
        unsupported.push("unparsed_attendance");
    }

    return {
        requirements,
        unsupported: [...new Set(unsupported)]
    };
}
