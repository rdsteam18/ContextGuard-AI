
import {
    extractEntities
} from "../utils/helpers.mjs";

import {
    classifyDocuments
} from "./authority.mjs";

import {
    selectPolicy,
    parseRequirements
} from "./policy.mjs";

import {
    resolveStudentFacts
} from "./corrections.mjs";

import {
    evaluateRequirements
} from "./reasoning.mjs";

export function analyzeDeterministically(request) {
    const { student, company } = extractEntities(
        request.question
    );

    const documents = classifyDocuments(
        request.documents
    );

    const { policy, conflicts } = selectPolicy(
        documents,
        company
    );

    if (!student || !company || !policy) {
        return {
            decision: "insufficient_info",
            evidence: policy ? [policy.id] : [],
            needsAI: true,
            reason: "Unable to resolve entities or final policy."
        };
    }

    if (conflicts.length > 0) {
        return {
            decision: "insufficient_info",
            evidence: conflicts.map(doc => doc.id),
            needsAI: true,
            reason: "Multiple final policies require resolution."
        };
    }

    const { requirements, unsupported } =
        parseRequirements(policy.text);

    const facts = resolveStudentFacts(
        documents,
        student
    );

    return evaluateRequirements(
        policy,
        requirements,
        facts,
        unsupported
    );
}

export async function analyzeCase(request) {
    const result = analyzeDeterministically(request);

    if (!result.evidence.length) {
        throw new Error(
            "No authoritative policy identified."
        );
    }

    return {
        decision: result.decision,
        evidence: result.evidence
    };
}
