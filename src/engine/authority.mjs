
import {
    normalizeText
} from "../utils/helpers.mjs";

export function classifyDocument(document) {
    const text = normalizeText(document.text);

    // Unofficial sources cannot establish official facts.
    if (
        /\b(rumou?r|gossip|unofficial|hearsay)\b/.test(text) ||
        /\bmessage from (?:a |the )?(senior|friend|student)\b/.test(text) ||
        /\b(student group chat|whatsapp forward|personal opinion)\b/.test(text)
    ) {
        return {
            ...document,
            type: "unofficial",
            authority: 0
        };
    }

    const isPolicy =
        /\b(policy|eligibility criteria|eligibility requirements|drive criteria)\b/.test(text);

    const isCorrection =
        /\b(correction|corrigendum|rectification|corrected|supersedes|replaces)\b/.test(text);

    const isOfficial =
        /\b(official|registrar|exam cell|examination cell|placement office|placement cell|academic office|university transcript)\b/.test(text);

    if (isPolicy) {
        if (
            /\b(draft|proposed|preliminary|tentative)\b/.test(text) &&
            !/\bfinal policy\b|\bpolicy\s*\(final\)/.test(text)
        ) {
            return {
                ...document,
                type: "draft_policy",
                authority: 20
            };
        }

        if (
            /\b(final|approved|ratified|effective)\b/.test(text) ||
            isOfficial
        ) {
            return {
                ...document,
                type: "final_policy",
                authority: 100
            };
        }

        return {
            ...document,
            type: "policy",
            authority: 40
        };
    }

    if (isCorrection && isOfficial) {
        return {
            ...document,
            type: "official_correction",
            authority: 100
        };
    }

    if (isOfficial) {
        return {
            ...document,
            type: "official_record",
            authority: 80
        };
    }

    return {
        ...document,
        type: "unknown",
        authority: 0
    };
}

export function classifyDocuments(documents) {
    return documents.map(classifyDocument);
}

export function isTrustedStudentRecord(document) {
    return [
        "official_record",
        "official_correction"
    ].includes(document.type);
}

export function isFinalPolicy(document) {
    return document.type === "final_policy";
}
