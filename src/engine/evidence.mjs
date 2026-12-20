
import {
    unique
} from "../utils/helpers.mjs";

export function minimalEvidence(policyId, requirements) {
    let best = null;

    function search(index, selected) {
        const current = unique(selected);

        if (current.length > 5) return;

        if (best && current.length >= best.length) {
            return;
        }

        if (index === requirements.length) {
            best = current;
            return;
        }

        const options = requirements[index].evidence || [];

        for (const id of options) {
            search(index + 1, [...current, id]);
        }
    }

    search(0, [policyId]);

    return best;
}

export function disqualifierEvidence(policyId, failures) {
    const candidates = failures
        .filter(f => f.evidence?.length)
        .map(f => unique([
            policyId,
            f.evidence[0]
        ]))
        .sort((a, b) => a.length - b.length);

    return candidates[0] || null;
}

export function conflictEvidence(policyId, conflict) {
    return unique([
        policyId,
        ...conflict.evidence
    ]);
}

export function missingEvidence(policyId, missing) {
    const pending = missing.find(
        item => item.evidence?.length
    );

    return unique([
        policyId,
        ...(pending ? pending.evidence : [])
    ]);
}
