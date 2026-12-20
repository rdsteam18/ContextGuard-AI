
import {
    mentions
} from "../utils/helpers.mjs";

export function resolveCorrectionChains(
    documents,
    student
) {
    const edges = new Map();

    const corrections = documents.filter(
        doc =>
            doc.type === "official_correction" &&
            mentions(doc.text, student)
    );

    for (const correction of corrections) {
        const references = documents.filter(doc => {
            if (doc.id === correction.id) {
                return false;
            }

            if (!mentions(doc.text, student)) {
                return false;
            }

            if (![
                "official_record",
                "official_correction"
            ].includes(doc.type)) {
                return false;
            }

            const pattern =
                /\b(supersedes|replaces|corrects|amends)\b/i;

            const match = correction.text.match(pattern);

            if (!match) return false;

            const referenceText =
                correction.text.slice(
                    match.index + match[0].length
                );

            return mentions(referenceText, doc.id);
        });

        for (const original of references) {
            if (!edges.has(original.id)) {
                edges.set(original.id, new Set());
            }

            edges.get(original.id).add(correction.id);
        }
    }

    function reaches(start, target, visited = new Set()) {
        if (start === target) return true;
        if (visited.has(start)) return false;

        visited.add(start);

        for (const next of edges.get(start) || []) {
            if (reaches(next, target, visited)) {
                return true;
            }
        }

        return false;
    }

    const superseded = new Set();

    for (const [original, replacements] of edges) {
        const cyclic = [...replacements].some(
            replacement => reaches(replacement, original)
        );

        if (!cyclic) {
            superseded.add(original);
        }
    }

    return {
        superseded,
        edges
    };
}
