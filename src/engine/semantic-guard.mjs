
import {
    classifyDocuments
} from "./authority.mjs";

import {
    extractEntities,
    mentions
} from "../utils/helpers.mjs";

import {
    validateResponse
} from "./validator.mjs";

export function inspectEvidence(result, request) {
    const validated = validateResponse(
        result,
        request
    );

    const documents = classifyDocuments(
        request.documents
    );

    const selected = documents.filter(
        doc => validated.evidence.includes(doc.id)
    );

    const { student, company } = extractEntities(
        request.question
    );

    const issues = [];

    const finalPolicies = documents.filter(
        doc =>
            doc.type === "final_policy" &&
            (!company || mentions(doc.text, company))
    );

    const selectedFinalPolicies = selected.filter(
        doc => finalPolicies.some(
            policy => policy.id === doc.id
        )
    );

    if (
        finalPolicies.length > 0 &&
        selectedFinalPolicies.length === 0
    ) {
        issues.push("Missing applicable final policy");
    }

    for (const doc of selected) {
        if (doc.type === "unofficial") {
            issues.push(
                `Unofficial evidence: ${doc.id}`
            );
        }

        if (
            doc.type === "draft_policy" &&
            finalPolicies.length > 0
        ) {
            issues.push(
                `Superseded draft: ${doc.id}`
            );
        }

        if (
            doc.type === "final_policy" &&
            company &&
            !mentions(doc.text, company)
        ) {
            issues.push(
                `Unrelated company policy: ${doc.id}`
            );
        }
    }

    return {
        valid: issues.length === 0,
        issues,
        selected,
        student,
        company
    };
}

export function chooseBestResult(
    aiResult,
    localResult,
    request
) {
    let aiCheck = null;
    let localCheck = null;

    try {
        if (aiResult) {
            aiCheck = inspectEvidence(
                aiResult,
                request
            );
        }
    } catch {
        aiCheck = null;
    }

    try {
        if (localResult) {
            localCheck = inspectEvidence(
                localResult,
                request
            );
        }
    } catch {
        localCheck = null;
    }

    if (aiCheck?.valid) {
        // Use the smaller local proof only when the
        // local engine fully resolved its supported case.
        if (
            localCheck?.valid &&
            !localResult.needsAI &&
            localResult.decision === aiResult.decision &&
            localResult.decision !== "insufficient_info" &&
            localResult.evidence.length <
                aiResult.evidence.length
        ) {
            return {
                decision: localResult.decision,
                evidence: localResult.evidence
            };
        }

        return {
            decision: aiResult.decision,
            evidence: aiResult.evidence
        };
    }

    if (localCheck?.valid) {
        return {
            decision: localResult.decision,
            evidence: localResult.evidence
        };
    }

    // Avoid rejecting potentially valid unfamiliar
    // document formats solely because of regex heuristics.
    if (aiCheck) {
        return {
            decision: aiResult.decision,
            evidence: aiResult.evidence
        };
    }

    if (localCheck) {
        return {
            decision: localResult.decision,
            evidence: localResult.evidence
        };
    }

    return null;
}
