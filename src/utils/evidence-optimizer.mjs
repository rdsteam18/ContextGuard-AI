function uniqueIds(ids) {
    return [...new Set(ids)];
}

function compareSets(a, b) {
    if (a.length !== b.length) {
        return a.length - b.length;
    }

    return JSON.stringify(a)
        .localeCompare(JSON.stringify(b));
}

export function optimizeEvidence({
    decision,
    policyIds,
    requirements,
    documents,
    maxEvidence = 5
}) {
    const validIds = new Set(
        documents.map(doc => doc.id)
    );

    function validateIds(ids) {
        return (
            Array.isArray(ids) &&
            ids.every(id => validIds.has(id))
        );
    }

    if (
        !validateIds(policyIds) ||
        policyIds.length === 0
    ) {
        throw new Error("Invalid policy evidence.");
    }

    const base = uniqueIds(policyIds);

    let best = null;

    function consider(ids) {
        if (!validateIds(ids)) return;

        const candidate = uniqueIds([
            ...base,
            ...ids
        ]);

        if (
            candidate.length === 0 ||
            candidate.length > maxEvidence
        ) {
            return;
        }

        if (
            best === null ||
            compareSets(candidate, best) < 0
        ) {
            best = candidate;
        }
    }

    if (decision === "ineligible") {
        // A single proven disqualifier is enough.

        for (const requirement of requirements) {
            if (requirement.status !== "fail") {
                continue;
            }

            for (const proof of requirement.proofs ?? []) {
                if (proof.length > 0) {
                    consider(proof);
                }
            }
        }

    } else if (decision === "eligible") {
        // Every policy requirement must be proven.

        if (
            requirements.length === 0 ||
            requirements.some(
                item => item.status !== "pass"
            )
        ) {
            return null;
        }

        function search(index, selected) {
            const current = uniqueIds([
                ...base,
                ...selected
            ]);

            if (current.length > maxEvidence) {
                return;
            }

            if (
                best !== null &&
                current.length > best.length
            ) {
                return;
            }

            if (index === requirements.length) {
                consider(selected);
                return;
            }

            const requirement = requirements[index];

            for (const proof of requirement.proofs ?? []) {
                if (
                    proof.length === 0 ||
                    !validateIds(proof)
                ) {
                    continue;
                }

                search(
                    index + 1,
                    uniqueIds([
                        ...selected,
                        ...proof
                    ])
                );
            }
        }

        search(0, []);

    } else if (decision === "insufficient_info") {
        // Never use uncertainty to hide a proven failure.

        if (
            requirements.some(
                item => item.status === "fail"
            )
        ) {
            return null;
        }

        const unresolved = requirements.filter(
            item =>
                item.status === "missing" ||
                item.status === "conflict"
        );

        for (const requirement of unresolved) {
            if (requirement.status === "conflict") {
                for (
                    const proof of requirement.proofs ?? []
                ) {
                    if (uniqueIds(proof).length >= 2) {
                        consider(proof);
                    }
                }

            } else {
                const gapProofs = requirement.proofs ?? [];

                if (gapProofs.length === 0) {
                    consider([]);
                } else {
                    for (const proof of gapProofs) {
                        consider(proof);
                    }
                }
            }
        }

    } else {
        throw new Error("Unknown decision.");
    }

    return best;
}
