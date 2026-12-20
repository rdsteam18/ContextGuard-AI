
import {
    minimalEvidence,
    disqualifierEvidence,
    conflictEvidence,
    missingEvidence
} from "./evidence.mjs";

import {
    optimizeEvidence
} from "../utils/evidence-optimizer.mjs";

export function meetsRequirement(value, requirement) {
    switch (requirement.operator) {
        case "gte":
            return value >= requirement.value;

        case "gt":
            return value > requirement.value;

        case "lte":
            return value <= requirement.value;

        case "lt":
            return value < requirement.value;

        case "eq":
            return value === requirement.value;

        default:
            return false;
    }
}

export function evaluateRequirements(
    policy,
    requirements,
    facts,
    unsupported = [],
    documents = null
) {
    const passed = [];
    const failed = [];
    const missing = [];
    const conflicts = [];

    for (const requirement of requirements) {
        const fact = facts[requirement.key];

        if (!fact) {
            missing.push({
                key: requirement.key,
                evidence: []
            });
            continue;
        }

        if (fact.status === "conflict") {
            conflicts.push({
                key: requirement.key,
                evidence: fact.evidence
            });
            continue;
        }

        if (fact.status === "pending") {
            missing.push({
                key: requirement.key,
                evidence: fact.evidence
            });
            continue;
        }

        const evaluation = {
            key: requirement.key,
            actual: fact.value,
            required: requirement.value,
            evidence: fact.evidence
        };

        if (meetsRequirement(fact.value, requirement)) {
            passed.push(evaluation);
        } else {
            failed.push(evaluation);
        }
    }

    const details = {
        passed,
        failed,
        missing,
        conflicts,
        unsupported
    };

    // Complex exceptions require semantic analysis first.
    if (unsupported.length > 0) {
        return {
            decision: "insufficient_info",
            evidence: [policy.id],
            needsAI: true,
            details
        };
    }

    const buildOptimized = (decision) => {
        if (!Array.isArray(documents) || documents.length === 0) {
            return null;
        }

        const optReqs = [
            ...passed.map(item => ({
                status: "pass",
                proofs: [item.evidence]
            })),
            ...failed.map(item => ({
                status: "fail",
                proofs: [item.evidence]
            })),
            ...conflicts.map(item => ({
                status: "conflict",
                proofs: [item.evidence]
            })),
            ...missing.map(item => ({
                status: "missing",
                proofs: item.evidence.length > 0 ? [item.evidence] : []
            }))
        ];

        return optimizeEvidence({
            decision,
            policyIds: [policy.id],
            requirements: optReqs,
            documents,
            maxEvidence: 5
        });
    };

    // One proven disqualifier is sufficient.
    if (failed.length > 0) {
        const evidence = buildOptimized("ineligible") ||
            disqualifierEvidence(policy.id, failed);

        return {
            decision: "ineligible",
            evidence,
            needsAI: false,
            details
        };
    }

    if (conflicts.length > 0) {
        const evidence = buildOptimized("insufficient_info") ||
            conflictEvidence(policy.id, conflicts[0]);

        return {
            decision: "insufficient_info",
            evidence,
            needsAI: false,
            details
        };
    }

    if (missing.length > 0) {
        const evidence = buildOptimized("insufficient_info") ||
            missingEvidence(policy.id, missing);

        return {
            decision: "insufficient_info",
            evidence,
            needsAI: false,
            details
        };
    }

    if (requirements.length === 0) {
        return {
            decision: "insufficient_info",
            evidence: [policy.id],
            needsAI: true,
            details
        };
    }

    const evidence = buildOptimized("eligible") ||
        minimalEvidence(policy.id, passed);

    if (!evidence) {
        return {
            decision: "insufficient_info",
            evidence: [policy.id],
            needsAI: true,
            details
        };
    }

    return {
        decision: "eligible",
        evidence,
        needsAI: false,
        details
    };
}
