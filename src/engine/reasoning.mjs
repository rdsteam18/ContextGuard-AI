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
    documents = null,
    policyIds = null
) {
    const basePolicyIds = Array.isArray(policyIds) && policyIds.length > 0
        ? [...new Set(policyIds)]
        : [policy.id];

    const passed = [];
    const failed = [];
    const missing = [];
    const conflicts = [];

    for (const requirement of requirements) {
        const fact = facts[requirement.key];

        if (!fact) {
            // Distinguish missing record from percentage-only record when CGPA is required.
            if (requirement.key === "cgpa" && facts.percentage) {
                missing.push({
                    key: "cgpa",
                    required: requirement.value,
                    operator: requirement.operator,
                    reason: `Record contains percentage only (${facts.percentage.value ?? "conflicting"}%); CGPA cannot be inferred or converted.`,
                    evidence: facts.percentage.evidence
                });
                continue;
            }

            missing.push({
                key: requirement.key,
                required: requirement.value,
                operator: requirement.operator,
                reason: `No authoritative ${requirement.key} record found.`,
                evidence: []
            });
            continue;
        }

        if (fact.status === "conflict") {
            conflicts.push({
                key: requirement.key,
                required: requirement.value,
                operator: requirement.operator,
                evidence: fact.evidence
            });
            continue;
        }

        if (fact.status === "pending") {
            missing.push({
                key: requirement.key,
                required: requirement.value,
                operator: requirement.operator,
                reason: `Authoritative ${requirement.key} verification is pending.`,
                evidence: fact.evidence
            });
            continue;
        }

        const evaluation = {
            key: requirement.key,
            actual: fact.value,
            required: requirement.value,
            operator: requirement.operator,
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
            evidence: basePolicyIds,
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
            policyIds: basePolicyIds,
            requirements: optReqs,
            documents,
            maxEvidence: 5
        });
    };

    // One proven disqualifier is sufficient (even when another metric like CGPA is percentage-only or missing).
    if (failed.length > 0) {
        const evidence = buildOptimized("ineligible") ||
            disqualifierEvidence(basePolicyIds[0], failed);

        return {
            decision: "ineligible",
            evidence,
            needsAI: false,
            details
        };
    }

    if (conflicts.length > 0) {
        const evidence = buildOptimized("insufficient_info") ||
            conflictEvidence(basePolicyIds[0], conflicts[0]);

        return {
            decision: "insufficient_info",
            evidence,
            needsAI: false,
            details
        };
    }

    if (missing.length > 0) {
        const evidence = buildOptimized("insufficient_info") ||
            missingEvidence(basePolicyIds[0], missing);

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
            evidence: basePolicyIds,
            needsAI: true,
            details
        };
    }

    const evidence = buildOptimized("eligible") ||
        minimalEvidence(basePolicyIds[0], passed);

    if (!evidence) {
        return {
            decision: "insufficient_info",
            evidence: basePolicyIds,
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
