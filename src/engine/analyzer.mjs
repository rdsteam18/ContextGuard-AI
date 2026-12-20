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

import {
    isAIEnabled
} from "../ai/gemini.mjs";

import {
    analyzeWithFallback
} from "../ai/fallback.mjs";

import {
    chooseBestResult
} from "./semantic-guard.mjs";

import {
    validateResponse
} from "./validator.mjs";

function ignoredReason(doc, selectedIds, ratificationId, company, student) {
    if (doc.type === "unofficial") {
        return "Unofficial source or rumor cannot establish policy or student facts.";
    }
    if (doc.type === "draft_policy" && doc.id !== ratificationId) {
        return "Draft policy superseded or not officially ratified.";
    }
    if (doc.type === "policy_ratification" && doc.id !== ratificationId) {
        return "Approval circular does not validly ratify the target policy.";
    }
    if (doc.type === "final_policy") {
        return company
            ? `Policy is for another company or was superseded by the effective policy.`
            : "Not selected as the effective policy.";
    }
    if (doc.type === "official_record" || doc.type === "official_correction") {
        return student
            ? "Record was superseded by a correction, belongs to another student, or was not needed for the minimal proof."
            : "Not used in minimal proof.";
    }
    return "Irrelevant or non-authoritative document.";
}

function buildExplanation(request, documents, policySelection, localResult, student, company) {
    const selectedIds = new Set(localResult.evidence || []);
    const byId = new Map(documents.map(d => [d.id, d]));

    const evidenceItems = (localResult.evidence || [])
        .map(id => byId.get(id))
        .filter(Boolean)
        .map(doc => ({
            id: doc.id,
            text: doc.text,
            type: doc.type,
            authority: doc.authority
        }));

    const ignoredDocuments = documents
        .filter(doc => !selectedIds.has(doc.id))
        .map(doc => ({
            id: doc.id,
            type: doc.type,
            reason: ignoredReason(
                doc,
                selectedIds,
                policySelection?.ratification?.id,
                company,
                student
            ),
            excerpt: doc.text
        }));

    const relationships = [...(policySelection?.relationships || [])];

    // Also include explicit record correction relationships from documents.
    for (const doc of documents) {
        if (doc.type === "official_correction") {
            const match = doc.text.match(/\b(?:replaces|supersedes)\s+(?:record\s+)?([A-Za-z][A-Za-z0-9_-]*\d+)\b/i);
            if (match && byId.has(match[1])) {
                relationships.push({
                    type: "correction",
                    from: doc.id,
                    to: match[1],
                    summary: `${doc.id} officially corrects ${match[1]}`
                });
            }
        }
    }

    let summary = "Insufficient information to determine eligibility.";
    if (localResult.decision === "eligible") {
        summary = "All effective policy requirements are proven satisfied by authoritative records.";
    } else if (localResult.decision === "ineligible") {
        summary = "At least one effective policy requirement is proven failed by an authoritative record.";
    } else if (localResult.details?.conflicts?.length > 0) {
        summary = "Conflicting equal-authority records prevent a deterministic decision.";
    } else if (localResult.details?.missing?.some(m => String(m.reason || "").includes("percentage only"))) {
        summary = "Academic record provides percentage only; CGPA cannot be inferred or converted.";
    }

    return {
        summary,
        effectivePolicy: policySelection?.policy
            ? {
                id: policySelection.policy.id,
                text: policySelection.policy.text,
                type: policySelection.policy.type,
                ratifiedBy: policySelection.ratification
                    ? {
                        id: policySelection.ratification.id,
                        text: policySelection.ratification.text
                    }
                    : null
            }
            : null,
        requirements: localResult.details || {
            passed: [],
            failed: [],
            missing: [],
            conflicts: [],
            unsupported: []
        },
        evidenceItems,
        relationships,
        ignoredDocuments
    };
}

export function analyzeDeterministically(request, { includeTrace = false } = {}) {
    const { student, company } = extractEntities(
        request.question
    );

    const documents = classifyDocuments(
        request.documents
    );

    const policySelection = selectPolicy(
        documents,
        company
    );

    const { policy, conflicts, policyEvidenceIds } = policySelection;

    if (!student || !company || !policy) {
        const result = {
            decision: "insufficient_info",
            evidence: policy ? [policy.id] : [],
            needsAI: true
        };
        if (includeTrace) {
            result.explanation = buildExplanation(request, documents, policySelection, result, student, company);
        }
        return result;
    }

    if (conflicts.length > 0) {
        const result = {
            decision: "insufficient_info",
            evidence: conflicts.map(doc => doc.id),
            needsAI: true,
            details: {
                passed: [],
                failed: [],
                missing: [],
                conflicts: [{ key: "policy", evidence: conflicts.map(doc => doc.id) }],
                unsupported: []
            }
        };
        if (includeTrace) {
            result.explanation = buildExplanation(request, documents, policySelection, result, student, company);
        }
        return result;
    }

    const { requirements, unsupported } =
        parseRequirements(policy.text);

    const facts = resolveStudentFacts(
        documents,
        student
    );

    const result = evaluateRequirements(
        policy,
        requirements,
        facts,
        unsupported,
        request.documents,
        policyEvidenceIds
    );

    if (includeTrace) {
        result.explanation = buildExplanation(request, documents, policySelection, result, student, company);
    }

    return result;
}

function cleanResult(result, request) {
    const validated = validateResponse(
        result,
        request
    );

    return {
        decision: validated.decision,
        evidence: validated.evidence
    };
}

export async function analyzeCase(
    request,
    {
        env = process.env,
        aiAnalyzer = analyzeWithFallback
    } = {}
) {
    let localResult = null;

    try {
        localResult = analyzeDeterministically(request);
    } catch {
        console.warn("Local reasoning failed.");
    }

    const shouldUseAI =
        isAIEnabled(env) &&
        (
            env.AI_MODE !== "fallback" ||
            !localResult ||
            localResult.needsAI ||
            localResult.decision === "insufficient_info"
        );

    if (shouldUseAI) {
        try {
            const aiResult = cleanResult(
                await aiAnalyzer(request, { env }),
                request
            );

            const bestResult = chooseBestResult(
                aiResult,
                localResult,
                request
            );

            if (!bestResult) {
                throw new Error(
                    "No valid evidence result available."
                );
            }

            console.log("Analysis engine: Hybrid");

            return cleanResult(bestResult, request);

        } catch {
            console.warn(
                "Gemini unavailable. Using local fallback."
            );
        }
    }

    if (localResult?.evidence?.length) {
        console.log("Analysis engine: deterministic");

        return cleanResult(localResult, request);
    }

    // Last-resort response when no policy can be resolved.
    const documents = classifyDocuments(
        request.documents
    );

    const policy = documents.find(
        doc => doc.type === "final_policy"
    ) || documents.find(
        doc => doc.type === "policy"
    );

    return cleanResult({
        decision: "insufficient_info",
        evidence: [
            policy?.id || request.documents[0].id
        ]
    }, request);
}

export function analyzeWithExplanation(request) {
    const localResult = analyzeDeterministically(request, { includeTrace: true });

    let evidence = localResult.evidence;
    if (!evidence || evidence.length === 0) {
        const docs = classifyDocuments(request.documents);
        const policy = docs.find(doc => doc.type === "final_policy") ||
            docs.find(doc => doc.type === "policy");
        evidence = [policy?.id || request.documents[0].id];
    }

    const validated = validateResponse(
        { decision: localResult.decision, evidence },
        request
    );

    return {
        case_id: validated.case_id,
        decision: validated.decision,
        evidence: validated.evidence,
        explanation: localResult.explanation
    };
}
