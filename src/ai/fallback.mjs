import {
    analyzeWithGemini
} from "./gemini.mjs";

export async function analyzeWithFallback(
    request,
    {
        env = process.env,
        analyzer = analyzeWithGemini
    } = {}
) {
    const models = [
        env.GEMINI_MODEL || "gemini-3.5-flash",
        env.GEMINI_FALLBACK_MODEL ||
            "gemini-3.1-flash-lite"
    ];

    const uniqueModels = [...new Set(models)];

    const startedAt = Date.now();

    const totalBudget = 22000;

    let lastError;

    for (const model of uniqueModels) {
        const remaining =
            totalBudget - (Date.now() - startedAt);

        if (remaining < 2000) break;

        try {
            const result = await analyzer(request, {
                env: {
                    ...env,
                    GEMINI_MODEL: model,
                    AI_TIMEOUT_MS: String(
                        Math.min(12000, remaining)
                    )
                }
            });

            console.log(`AI model used: ${model}`);

            return result;

        } catch (error) {
            lastError = error;

            const message = String(error.message);

            // Invalid credentials cannot be fixed
            // by switching models.
            if (/\b(401|403)\b/.test(message)) {
                break;
            }

            console.warn(
                `AI model unavailable: ${model}`
            );
        }
    }

    throw lastError ||
        new Error("AI fallback budget exhausted.");
}
