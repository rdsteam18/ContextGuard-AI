
import {
    validateRequest,
    validateResponse
} from "../../src/engine/validator.mjs";

import {
    analyzeCase
} from "../../src/engine/analyzer.mjs";

const HEADERS = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
};

function respond(statusCode, data, extraHeaders = {}) {
    return {
        statusCode,
        headers: {
            ...HEADERS,
            ...extraHeaders
        },
        body: JSON.stringify(data)
    };
}

export const handler = async (event) => {
    const startedAt = Date.now();

    if (event.httpMethod === "OPTIONS") {
        return {
            statusCode: 204,
            headers: HEADERS,
            body: ""
        };
    }

    if (event.httpMethod !== "POST") {
        return respond(405, {
            error: "Method not allowed. Use POST."
        }, {
            Allow: "POST, OPTIONS"
        });
    }

    let request;

    try {
        const rawBody = event.isBase64Encoded
            ? Buffer.from(event.body || "", "base64")
                .toString("utf8")
            : event.body || "";

        if (Buffer.byteLength(rawBody, "utf8") > 1048576) {
            return respond(413, {
                error: "Request is too large."
            });
        }

        const payload = JSON.parse(rawBody);

        request = validateRequest(payload);

    } catch (error) {
        return respond(400, {
            error: error.message
        });
    }

    try {
        const result = await analyzeCase(request);
        const response = validateResponse(result, request);

        console.log(JSON.stringify({
            event: "case_analyzed",
            decision: response.decision,
            document_count: request.documents.length,
            evidence_count: response.evidence.length,
            duration_ms: Date.now() - startedAt
        }));

        return respond(200, response);

    } catch (error) {
        console.error("Analysis failed:", error.message);

        return respond(500, {
            error: "Unable to analyze the case."
        });
    }
};
