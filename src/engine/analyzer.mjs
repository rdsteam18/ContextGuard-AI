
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
            needsAI: true
        };
    }

    if (conflicts.length > 0) {
        return {
            decision: "insufficient_info",
            evidence: conflicts.map(doc => doc.id),
            needsAI: true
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
        unsupported,
        request.documents
    );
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
