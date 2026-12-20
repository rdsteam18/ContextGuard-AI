
import {
    minimalEvidence,
    disqualifierEvidence,
    conflictEvidence,
    missingEvidence
} from "./evidence.mjs";

export function meetsRequirement(value, requirement) {
    switch (requirement.operator) {
        case "gte":
            return value >= requirement.value;

        case "lte":
            return value <= requirement.value;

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
    unsupported = []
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

    // One proven disqualifier is sufficient.
    if (failed.length > 0) {
        return {
            decision: "ineligible",
            evidence: disqualifierEvidence(
                policy.id,
                failed
            ),
            needsAI: false,
            details
        };
    }

    if (conflicts.length > 0) {
        return {
            decision: "insufficient_info",
            evidence: conflictEvidence(
                policy.id,
                conflicts[0]
            ),
            needsAI: false,
            details
        };
    }

    if (missing.length > 0) {
        return {
            decision: "insufficient_info",
            evidence: missingEvidence(
                policy.id,
                missing
            ),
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

    const evidence = minimalEvidence(
        policy.id,
        passed
    );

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
