export function scoreCase(actual, testCase) {
    const validDecisions = [
        "eligible",
        "ineligible",
        "insufficient_info"
    ];

    const validIds = new Set(
        testCase.documents.map(doc => doc.id)
    );

    const evidence = actual?.evidence;

    const valid =
        actual?.case_id === testCase.case_id &&
        validDecisions.includes(actual?.decision) &&
        Array.isArray(evidence) &&
        evidence.length >= 1 &&
        evidence.length <= 5 &&
        new Set(evidence).size === evidence.length &&
        evidence.every(id => validIds.has(id));

    if (!valid) {
        return {
            valid: false,
            decisionPoints: 0,
            evidencePoints: 0,
            score: 0,
            reason: "Invalid API response"
        };
    }

    const expected = testCase.expected;

    const acceptedSets = Array.isArray(
        expected.evidence[0]
    )
        ? expected.evidence
        : [expected.evidence];

    const decisionPoints =
        actual.decision === expected.decision
            ? 40
            : 0;

    let best = null;

    for (const set of acceptedSets) {
        const matching = evidence.filter(
            id => set.includes(id)
        );

        const points =
            120 * matching.length /
            (evidence.length + set.length);

        const candidate = {
            evidencePoints: points,

            missing: set.filter(
                id => !evidence.includes(id)
            ),

            unnecessary: evidence.filter(
                id => !set.includes(id)
            ),

            expectedEvidence: set
        };

        if (
            best === null ||
            points > best.evidencePoints
        ) {
            best = candidate;
        }
    }

    return {
        valid: true,
        decisionPoints,
        ...best,

        score:
            decisionPoints + best.evidencePoints,

        decisionCorrect: decisionPoints === 40,

        evidenceExact:
            best.missing.length === 0 &&
            best.unnecessary.length === 0
    };
}
