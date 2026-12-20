
import {
    normalizeText,
    mentions,
    sortById
} from "../utils/helpers.mjs";

import {
    isFinalPolicy
} from "./authority.mjs";

export function selectPolicy(documents, company) {
    if (!company) {
        return { policy: null, conflicts: [] };
    }

    const normalizedCompany = normalizeText(company);

    const candidates = sortById(
        documents.filter(doc => {
            if (!isFinalPolicy(doc) || !mentions(doc.text, company)) {
                return false;
            }

            const subject = normalizeText(doc.text).match(
                /^(.+?)\s+(?:placement\s+)?(?:drive\s+)?policy\b/
            );

            if (subject && subject[1] !== normalizedCompany) {
                return false;
            }

            return true;
        })
    );

    if (candidates.length === 0) {
        return {
            policy: null,
            conflicts: []
        };
    }

    if (candidates.length > 1) {
        const signatures = candidates.map(doc => {
            const parsed = parseRequirements(doc.text);

            return JSON.stringify({
                requirements: parsed.requirements,
                unsupported: parsed.unsupported
            });
        });

        const identical =
            candidates.every(doc =>
                normalizeText(doc.text) ===
                normalizeText(candidates[0].text)
            );

        if (!identical) {
            return {
                policy: candidates[0],
                conflicts: candidates.slice(0, 2)
            };
        }
    }

    return {
        policy: candidates[0],
        conflicts: []
    };
}

export function parseRequirements(policyText) {
    const text = normalizeText(policyText);
    const requirements = [];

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
        /(?:minimum\s+attendance\s*(?:of|is|:)?|attendance\s*(?:of\s*)?at least|attendance\s*>=)\s*(\d+(?:\.\d+)?)\s*%/
    );

    if (attendance) {
        requirements.push({
            key: "attendance",
            operator: "gte",
            value: Number(attendance[1])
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
