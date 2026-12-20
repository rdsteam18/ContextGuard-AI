
export const VALID_DECISIONS = Object.freeze([
    "eligible",
    "ineligible",
    "insufficient_info"
]);

export function validateRequest(payload) {
    if (!payload || typeof payload !== "object" ||
        Array.isArray(payload)) {
        throw new Error("Request must be a JSON object.");
    }

    const { case_id, question, documents } = payload;

    if (typeof case_id !== "string" || !case_id.trim()) {
        throw new Error("Valid case_id is required.");
    }

    if (typeof question !== "string" || !question.trim()) {
        throw new Error("Valid question is required.");
    }

    if (!Array.isArray(documents) ||
        documents.length < 1 ||
        documents.length > 30) {
        throw new Error("Provide between 1 and 30 documents.");
    }

    const ids = new Set();

    for (const doc of documents) {
        if (!doc || typeof doc !== "object" ||
            Array.isArray(doc)) {
            throw new Error("Invalid document.");
        }

        if (typeof doc.id !== "string" || !doc.id.trim()) {
            throw new Error("Every document requires an ID.");
        }

        if (typeof doc.text !== "string" || !doc.text.trim()) {
            throw new Error("Every document requires text.");
        }

        if (ids.has(doc.id)) {
            throw new Error(`Duplicate document ID: ${doc.id}`);
        }

        ids.add(doc.id);
    }

    return {
        case_id,
        question,
        documents: documents.map(({ id, text }) => ({
            id,
            text
        }))
    };
}

export function validateResponse(result, request) {
    if (!result || typeof result !== "object") {
        throw new Error("Invalid agent response.");
    }

    if (!VALID_DECISIONS.includes(result.decision)) {
        throw new Error("Invalid decision.");
    }

    if (!Array.isArray(result.evidence) ||
        result.evidence.length < 1 ||
        result.evidence.length > 5) {
        throw new Error("Evidence must contain 1 to 5 IDs.");
    }

    const allowedIds = new Set(
        request.documents.map(doc => doc.id)
    );

    const uniqueIds = new Set(result.evidence);

    if (uniqueIds.size !== result.evidence.length) {
        throw new Error("Duplicate evidence IDs.");
    }

    for (const id of result.evidence) {
        if (!allowedIds.has(id)) {
            throw new Error(`Unknown evidence ID: ${id}`);
        }
    }

    return {
        case_id: request.case_id,
        decision: result.decision,
        evidence: [...result.evidence]
    };
}
