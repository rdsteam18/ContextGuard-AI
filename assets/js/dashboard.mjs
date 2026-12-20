const $ = id => document.getElementById(id);

const state = {
    documents: [],
    demos: [],
    expected: null,
    originalDemo: null,
    result: null,
    busy: false
};

const defaultCase = {
    case_id: "CW-001",
    question: "Does Asha qualify for the Nexa drive?",
    documents: [
        {
            id: "D1",
            text: "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs."
        },
        {
            id: "D2",
            text: "Nexa drive policy (draft): CGPA of at least 7.5."
        },
        {
            id: "D3",
            text: "Official transcript, Asha: CGPA 7.2."
        },
        {
            id: "D4",
            text: "Message from a senior: Nexa now needs a CGPA of 8.0."
        },
        {
            id: "D5",
            text: "Exam cell record, Asha: no active backlogs."
        }
    ],
    expected: {
        decision: "eligible",
        evidence: ["D1", "D3", "D5"]
    }
};

const decisions = {
    eligible: {
        label: "Eligible",
        description: "The engine found sufficient evidence of eligibility."
    },
    ineligible: {
        label: "Ineligible",
        description: "The engine identified a disqualifying condition."
    },
    insufficient_info: {
        label: "Insufficient information",
        description: "Required evidence is missing or unresolved."
    }
};

let toastTimer;

function toast(message) {
    $("toast").textContent = message;
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        $("toast").hidden = true;
    }, 3000);
}

function showError(message = "") {
    $("form-error").textContent = message;
    $("form-error").hidden = !message;
}

function getPayload() {
    return {
        case_id: $("case-id").value.trim(),
        question: $("question").value.trim(),
        documents: state.documents.map(doc => ({
            id: doc.id,
            text: doc.text
        }))
    };
}

function clearResult() {
    state.result = null;
    $("result-content").hidden = true;
    $("loading-state").hidden = true;
    $("empty-state").hidden = false;
    $("latency").textContent = "—";
}

function invalidateResult() {
    clearResult();
    showError();
}

function updateCount() {
    $("document-count").textContent =
        `${state.documents.length} records`;

    $("add-document").disabled =
        state.busy || state.documents.length >= 30;
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function renderDocuments() {
    const container = $("documents");
    container.replaceChildren();

    state.documents.forEach((doc, index) => {
        const card = createElement("article", "document");
        const top = createElement("div", "document-top");

        const id = document.createElement("input");
        id.value = doc.id;
        id.required = true;
        id.setAttribute("aria-label",
            `Document ${index + 1} ID`);

        id.addEventListener("input", () => {
            doc.id = id.value;
            invalidateResult();
        });

        const remove = createElement(
            "button", "", "Remove"
        );
        remove.type = "button";
        remove.setAttribute("aria-label",
            `Remove document ${index + 1}`);

        remove.addEventListener("click", () => {
            state.documents.splice(index, 1);
            renderDocuments();
            invalidateResult();
        });

        const text = document.createElement("textarea");
        text.rows = 3;
        text.required = true;
        text.value = doc.text;
        text.setAttribute("aria-label",
            `Document ${index + 1} text`);

        text.addEventListener("input", () => {
            doc.text = text.value;
            invalidateResult();
        });

        top.append(id, remove);
        card.append(top, text);
        container.append(card);
    });

    updateCount();
}

function loadCase(item, trustedDemo = false) {
    $("case-id").value = item.case_id;
    $("question").value = item.question;

    state.documents = item.documents.map(doc => ({
        id: doc.id,
        text: doc.text
    }));

    state.expected = trustedDemo
        ? item.expected || null
        : null;

    state.originalDemo = trustedDemo
        ? JSON.stringify(getPayload())
        : null;

    renderDocuments();
    invalidateResult();
}

function validatePayload(payload) {
    if (!payload.case_id || !payload.question) {
        throw new Error("Case ID and question are required.");
    }

    if (!Array.isArray(payload.documents) ||
        payload.documents.length < 1 ||
        payload.documents.length > 30) {
        throw new Error("Provide between 1 and 30 documents.");
    }

    const ids = new Set();

    for (const doc of payload.documents) {
        if (typeof doc.id !== "string" ||
            typeof doc.text !== "string" ||
            !doc.id.trim() ||
            !doc.text.trim()) {
            throw new Error("Every document needs an ID and text.");
        }

        if (ids.has(doc.id)) {
            throw new Error(`Duplicate document ID: ${doc.id}`);
        }

        ids.add(doc.id);
    }
}

function validateResult(result, payload) {
    if (!result ||
        result.case_id !== payload.case_id ||
        !Object.hasOwn(decisions, result.decision)) {
        throw new Error("Invalid API response.");
    }

    const ids = result.evidence;

    if (!Array.isArray(ids) ||
        ids.length < 1 ||
        ids.length > 5 ||
        new Set(ids).size !== ids.length ||
        ids.some(id => !payload.documents.some(
            doc => doc.id === id
        ))) {
        throw new Error("API returned invalid evidence IDs.");
    }
}

function calculateScore(actual, expected) {
    const sets = Array.isArray(expected.evidence[0])
        ? expected.evidence
        : [expected.evidence];

    const decisionPoints =
        actual.decision === expected.decision ? 40 : 0;

    const evidencePoints = Math.max(
        ...sets.map(set => {
            const matching = actual.evidence.filter(
                id => set.includes(id)
            ).length;

            return 120 * matching /
                (actual.evidence.length + set.length);
        })
    );

    return {
        decisionPoints,
        evidencePoints,
        total: decisionPoints + evidencePoints
    };
}

function renderResult(result, payload, latency) {
    state.result = result;

    const decision = decisions[result.decision];

    $("decision-card").className =
        `decision ${result.decision}`;

    $("decision-label").textContent = decision.label;
    $("decision-description").textContent =
        decision.description;

    $("latency").textContent = `${latency} ms`;

    $("evidence-count").textContent =
        `${result.evidence.length} / 5`;

    $("evidence-progress").style.width =
        `${result.evidence.length / 5 * 100}%`;

    $("evidence-list").replaceChildren();

    for (const id of result.evidence) {
        const doc = payload.documents.find(
            item => item.id === id
        );

        const card = createElement(
            "article", "evidence-card"
        );

        card.append(
            createElement("strong", "", id),
            createElement("p", "", doc.text)
        );

        $("evidence-list").append(card);
    }

    const unchangedDemo =
        state.expected &&
        state.originalDemo === JSON.stringify(payload);

    if (unchangedDemo) {
        const score = calculateScore(
            result, state.expected
        );

        $("score-value").textContent =
            `${score.total.toFixed(2)} / 100`;

        $("score-detail").textContent =
            `Decision: ${score.decisionPoints}/40 · ` +
            `Evidence: ${score.evidencePoints.toFixed(2)}/60`;
    } else {
        $("score-value").textContent = "Not available";
        $("score-detail").textContent =
            "Scoring requires a known reference answer.";
    }

    $("json-output").textContent =
        JSON.stringify(result, null, 2);

    $("empty-state").hidden = true;
    $("loading-state").hidden = true;
    $("result-content").hidden = false;
}

function setBusy(busy) {
    state.busy = busy;

    document.querySelectorAll(
        "#case-form input, #case-form textarea, " +
        "#case-form button, #demo-select, " +
        "#reset-case, #import-button"
    ).forEach(element => {
        element.disabled = busy;
    });

    $("analyze-button").textContent = busy
        ? "Analyzing..."
        : "Analyze case";

    $("case-form").setAttribute(
        "aria-busy", String(busy)
    );

    updateCount();
}

async function analyze(event) {
    event.preventDefault();

    if (state.busy) return;

    showError();

    const payload = getPayload();

    try {
        validatePayload(payload);
    } catch (error) {
        showError(error.message);
        return;
    }

    clearResult();
    setBusy(true);

    $("empty-state").hidden = true;
    $("loading-state").hidden = false;

    const started = performance.now();

    try {
        const response = await fetch("/api/context-war", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(30000)
        });

        if (!response.ok) {
            throw new Error(`API returned HTTP ${response.status}.`);
        }

        const result = await response.json();

        validateResult(result, payload);

        $("api-status").textContent = "Online";
        $("api-status").style.color = "var(--green)";
        $("api-status-detail").textContent =
            "Last request successful";

        renderResult(
            result,
            payload,
            Math.round(performance.now() - started)
        );

        toast("Analysis completed.");

    } catch (error) {
        clearResult();

        $("api-status").textContent = "Error";
        $("api-status").style.color = "var(--red)";
        $("api-status-detail").textContent =
            "Last request failed";

        const message = error.name === "TimeoutError"
            ? "Analysis timed out. Please try again."
            : error.message;

        showError(message);

    } finally {
        setBusy(false);
    }
}

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;

    $("theme-toggle").textContent = theme === "dark"
        ? "Light mode"
        : "Dark mode";

    try {
        localStorage.setItem("contextguard-theme", theme);
    } catch {
        // Theme still works without persistent storage.
    }
}

function initTheme() {
    let saved;

    try {
        saved = localStorage.getItem("contextguard-theme");
    } catch {
        saved = null;
    }

    const systemTheme = matchMedia(
        "(prefers-color-scheme: light)"
    ).matches ? "light" : "dark";

    applyTheme(
        ["light", "dark"].includes(saved)
            ? saved
            : systemTheme
    );
}

async function initDemos() {
    try {
        const response = await fetch("./data/demo-cases.json");

        if (!response.ok) throw new Error("Demo unavailable");

        const data = await response.json();

        if (!Array.isArray(data) || !data.length) {
            throw new Error("Invalid demo library");
        }

        state.demos = data;

    } catch {
        state.demos = [defaultCase];
    }

    state.demos.forEach((item, index) => {
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = item.case_id;
        $("demo-select").append(option);
    });

    if (!state.busy) {
        loadCase(state.demos[0], true);
        $("demo-select").value = "0";
    }
}

$("case-form").addEventListener("submit", analyze);

$("case-id").addEventListener("input", invalidateResult);
$("question").addEventListener("input", invalidateResult);

$("theme-toggle").addEventListener("click", () => {
    applyTheme(
        document.documentElement.dataset.theme === "dark"
            ? "light"
            : "dark"
    );
});

$("add-document").addEventListener("click", () => {
    if (state.documents.length >= 30) return;

    let index = 1;

    while (state.documents.some(
        doc => doc.id === `D${index}`
    )) {
        index++;
    }

    state.documents.push({
        id: `D${index}`,
        text: ""
    });

    renderDocuments();
    invalidateResult();

    $("documents").lastElementChild
        ?.querySelector("textarea")?.focus();
});

$("demo-select").addEventListener("change", event => {
    if (event.target.value === "") return;

    loadCase(
        state.demos[Number(event.target.value)],
        true
    );
});

$("reset-case").addEventListener("click", () => {
    $("demo-select").value = "";

    loadCase({
        case_id: "CW-CUSTOM",
        question: "",
        documents: [{ id: "D1", text: "" }]
    });
});

$("import-button").addEventListener("click", () => {
    $("import-file").click();
});

$("import-file").addEventListener("change", async event => {
    const file = event.target.files[0];

    if (!file) return;

    try {
        if (file.size > 1024 * 1024) {
            throw new Error("JSON file exceeds 1 MB.");
        }

        const item = JSON.parse(await file.text());

        if (typeof item.case_id !== "string" ||
            typeof item.question !== "string") {
            throw new Error("Invalid case ID or question.");
        }

        validatePayload(item);

        $("demo-select").value = "";
        loadCase(item);
        toast("Case imported.");

    } catch (error) {
        showError(error.message);
    } finally {
        event.target.value = "";
    }
});

$("copy-result").addEventListener("click", async () => {
    if (!state.result) return;

    try {
        await navigator.clipboard.writeText(
            JSON.stringify(state.result, null, 2)
        );
        toast("Response copied.");
    } catch {
        toast("Clipboard unavailable. Select the JSON manually.");
    }
});

$("download-result").addEventListener("click", () => {
    if (!state.result) return;

    const blob = new Blob(
        [JSON.stringify(state.result, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "contextguard-result.json";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$("request-example").textContent = JSON.stringify({
    case_id: defaultCase.case_id,
    question: defaultCase.question,
    documents: defaultCase.documents
}, null, 2);

initTheme();
loadCase(defaultCase, true);
initDemos();
