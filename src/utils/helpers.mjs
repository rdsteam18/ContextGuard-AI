
export function normalizeText(value = "") {
    return String(value)
        .normalize("NFKC")
        .replace(/[’‘]/g, "'")
        .replace(/[–—]/g, "-")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

export function escapeRegex(value) {
    return String(value).replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
    );
}

export function mentions(text, entity) {
    if (!entity) return false;

    return new RegExp(
        `(?:^|[^\\p{L}\\p{N}])${escapeRegex(
            normalizeText(entity)
        )}(?=$|[^\\p{L}\\p{N}])`,
        "u"
    ).test(normalizeText(text));
}

export function unique(values) {
    return [...new Set(values)];
}

export function extractEntities(question) {
    const patterns = [
        /(?:does|is|can|will)\s+(.+?)\s+(?:qualify|eligible|be eligible|apply|participate|sit|attend)\s+(?:for|in|to)\s+(?:the\s+)?(.+?)(?:\s+(?:placement\s+)?drive|\?|$)/i,
        /(?:does|is|can|will)\s+(.+?)\s+(?:qualify|eligible|be eligible)\s+(?:for|in)\s+(?:the\s+)?(.+?)\??$/i
    ];

    for (const pattern of patterns) {
        const match = question.match(pattern);

        if (match) {
            return {
                student: match[1].trim(),
                company: match[2].trim()
            };
        }
    }

    return {
        student: null,
        company: null
    };
}

export function sortById(documents) {
    return [...documents].sort((a, b) =>
        a.id.localeCompare(b.id, undefined, {
            numeric: true
        })
    );
}
