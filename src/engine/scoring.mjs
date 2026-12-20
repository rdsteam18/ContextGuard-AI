
export function calculateScore(
    actual,
    expected,
    documents = null
) {
    const validDecisions = [
        "eligible",
        "ineligible",
        "insufficient_info"
    ];

    const evidence = actual?.evidence;

    const valid =
        validDecisions.includes(actual?.decision) &&
        Array.isArray(evidence) &&
        evidence.length >= 1 &&
        evidence.length <= 5 &&
        new Set(evidence).size === evidence.length &&
        evidence.every(id => typeof id === "string") &&
        (
            !documents ||
            evidence.every(id =>
                documents.some(doc => doc.id === id)
            )
        );

    if (!valid) {
        return {
            valid: false,
            decisionPoints: 0,
            evidencePoints: 0,
            total: 0
        };
    }

    const expectedSets = Array.isArray(
        expected.evidence[0]
    )
        ? expected.evidence
        : [expected.evidence];

    const decisionPoints =
        actual.decision === expected.decision
            ? 40
            : 0;

    let evidencePoints = 0;

    for (const expectedEvidence of expectedSets) {
        const matching = evidence.filter(
            id => expectedEvidence.includes(id)
        ).length;

        const points =
            120 * matching /
            (evidence.length + expectedEvidence.length);

        evidencePoints = Math.max(
            evidencePoints,
            points
        );
    }

    return {
        valid: true,
        decisionPoints,
        evidencePoints,
        total: decisionPoints + evidencePoints
    };
}
