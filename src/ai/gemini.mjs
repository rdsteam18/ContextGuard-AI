
import {
    SYSTEM_PROMPT,
    buildCasePrompt,
    RESPONSE_SCHEMA
} from "./prompts.mjs";

import {
    validateResponse
} from "../engine/validator.mjs";

export function isAIEnabled(env = process.env) {
    return (
        env.AI_ENABLED !== "false" &&
        Boolean(env.GEMINI_API_KEY?.trim())
    );
}

export async function analyzeWithGemini(
    request,
    {
        fetchImpl = globalThis.fetch,
        env = process.env
    } = {}
) {
    const apiKey = env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
        throw new Error("Gemini API key is missing.");
    }

    const model = (
        env.GEMINI_MODEL || "gemini-2.5-flash"
    ).replace(/^models\//, "");

    if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
        throw new Error("Invalid Gemini model.");
    }

    const configuredTimeout = Number(
        env.AI_TIMEOUT_MS || 15000
    );

    const timeout = Number.isFinite(configuredTimeout)
        ? Math.min(25000, Math.max(1000, configuredTimeout))
        : 15000;

    const endpoint =
        "https://generativelanguage.googleapis.com/v1beta/" +
        `models/${model}:generateContent`;

    const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
        },
        signal: AbortSignal.timeout(timeout),
        body: JSON.stringify({
            systemInstruction: {
                parts: [
                    { text: SYSTEM_PROMPT }
                ]
            },
            contents: [
                {
                    role: "user",
                    parts: [
                        { text: buildCasePrompt(request) }
                    ]
                }
            ],
            generationConfig: {
                temperature: 0,
                maxOutputTokens: 4096,
                responseMimeType: "application/json",
                responseSchema: RESPONSE_SCHEMA
            }
        })
    });

    if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));

    throw new Error(
        `Gemini HTTP ${response.status}: ` +
        (errorData.error?.message || "Unknown error")
    );
}

    const data = await response.json();

    const candidate = data.candidates?.[0];

    if (!candidate || candidate.finishReason !== "STOP") {
        throw new Error("Gemini returned incomplete output.");
    }

    const output = candidate.content?.parts
        ?.filter(part => !part.thought)
        .map(part => part.text || "")
        .join("")
        .trim();

    if (!output) {
        throw new Error("Gemini returned empty output.");
    }

    let parsed;

    try {
        parsed = JSON.parse(output);
    } catch {
        throw new Error("Gemini returned invalid JSON.");
    }

    const validated = validateResponse(
        parsed,
        request
    );

    return {
        decision: validated.decision,
        evidence: validated.evidence
    };
}
