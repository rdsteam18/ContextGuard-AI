export const API_ENDPOINT = "/api/context-war";
export const EXPLAIN_ENDPOINT = "/api/context-war/explain";

export const VALID_DECISIONS = Object.freeze([
    "eligible",
    "ineligible",
    "insufficient_info"
]);

export class ApiError extends Error {
    constructor(message, code, status = null) {
        super(message);

        this.name = "ApiError";
        this.code = code;
        this.status = status;
    }
}

export function validateRequest(payload) {
    if (!payload || typeof payload !== "object") {
        throw new ApiError(
            "Invalid request.",
            "INVALID_REQUEST"
        );
    }

    if (
        typeof payload.case_id !== "string" ||
        !payload.case_id.trim() ||
        typeof payload.question !== "string" ||
        !payload.question.trim()
    ) {
        throw new ApiError(
            "Case ID and question are required.",
            "INVALID_REQUEST"
        );
    }

    if (
        !Array.isArray(payload.documents) ||
        payload.documents.length < 1 ||
        payload.documents.length > 30
    ) {
        throw new ApiError(
            "Provide between 1 and 30 documents.",
            "INVALID_DOCUMENTS"
        );
    }

    const ids = new Set();

    for (const doc of payload.documents) {
        if (
            !doc ||
            typeof doc.id !== "string" ||
            !doc.id.trim() ||
            typeof doc.text !== "string" ||
            !doc.text.trim()
        ) {
            throw new ApiError(
                "Every document requires an ID and text.",
                "INVALID_DOCUMENT"
            );
        }

        if (ids.has(doc.id)) {
            throw new ApiError(
                `Duplicate document ID: ${doc.id}`,
                "DUPLICATE_ID"
            );
        }

        ids.add(doc.id);
    }

    return true;
}

export function validateApiResponse(result, payload) {
    if (
        !result ||
        typeof result !== "object" ||
        result.case_id !== payload.case_id ||
        !VALID_DECISIONS.includes(result.decision)
    ) {
        throw new ApiError(
            "The server returned an invalid decision.",
            "INVALID_RESPONSE"
        );
    }

    const evidence = result.evidence;

    if (
        !Array.isArray(evidence) ||
        evidence.length < 1 ||
        evidence.length > 5 ||
        new Set(evidence).size !== evidence.length
    ) {
        throw new ApiError(
            "Evidence must contain 1–5 unique IDs.",
            "INVALID_EVIDENCE"
        );
    }

    const validIds = new Set(
        payload.documents.map(doc => doc.id)
    );

    if (
        evidence.some(
            id =>
                typeof id !== "string" ||
                !validIds.has(id)
        )
    ) {
        throw new ApiError(
            "The server returned unknown evidence IDs.",
            "INVALID_EVIDENCE"
        );
    }

    return {
        case_id: result.case_id,
        decision: result.decision,
        evidence: [...evidence]
    };
}

function getHttpError(status) {
    switch (status) {
        case 400:
            return "The request contains invalid case data.";

        case 401:
        case 403:
            return "The API is unexpectedly restricted.";

        case 404:
            return "API endpoint not found.";

        case 405:
            return "The API does not accept this method.";

        case 413:
            return "The submitted case is too large.";

        case 429:
            return "Too many requests. Try again shortly.";

        case 502:
        case 503:
        case 504:
            return "The analysis service is temporarily unavailable.";

        default:
            return `Analysis failed with HTTP ${status}.`;
    }
}

export async function analyzeRequest(
    payload,
    {
        endpoint = API_ENDPOINT,
        timeout = 30000,
        signal,
        fetchImpl = globalThis.fetch
    } = {}
) {
    validateRequest(payload);

    const controller = new AbortController();

    let timedOut = false;

    const cancel = () => controller.abort();

    if (signal?.aborted) {
        throw new ApiError(
            "Analysis cancelled.",
            "CANCELLED"
        );
    }

    signal?.addEventListener(
        "abort",
        cancel,
        { once: true }
    );

    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeout);

    try {
        const response = await fetchImpl(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
            cache: "no-store"
        });

        if (!response.ok) {
            throw new ApiError(
                getHttpError(response.status),
                "HTTP_ERROR",
                response.status
            );
        }

        let result;

        try {
            result = await response.json();
        } catch (error) {
            if (controller.signal.aborted) {
                throw error;
            }

            throw new ApiError(
                "The API returned invalid JSON.",
                "INVALID_JSON"
            );
        }

        if (controller.signal.aborted) {
            throw new Error("Request aborted.");
        }

        return validateApiResponse(result, payload);

    } catch (error) {
        if (timedOut) {
            throw new ApiError(
                "Analysis timed out. Please try again.",
                "TIMEOUT"
            );
        }

        if (controller.signal.aborted) {
            throw new ApiError(
                "Analysis cancelled.",
                "CANCELLED"
            );
        }

        if (error instanceof ApiError) {
            throw error;
        }

        throw new ApiError(
            "Cannot connect to the analysis API. " +
            "Check your connection and server.",
            "NETWORK_ERROR"
        );

    } finally {
        clearTimeout(timer);

        signal?.removeEventListener(
            "abort",
            cancel
        );
    }
}
