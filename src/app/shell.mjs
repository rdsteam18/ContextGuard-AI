import { ROUTES, initRouter } from "./router.mjs";
import { analyzeRequest } from "../../assets/js/api-client.mjs";

const $ = id => document.getElementById(id);

const sessionStats = {
    analyzed: 0,
    eligible: 0,
    ineligible: 0,
    insufficient: 0,
    conflicts: 0,
    lastLatencyMs: null,
    history: []
};

function updateOverviewCards() {
    const docCount = document.querySelectorAll("#documents .document").length;
    if ($("ov-total-docs")) $("ov-total-docs").textContent = String(docCount);
    if ($("ov-analyzed")) $("ov-analyzed").textContent = String(sessionStats.analyzed);
    if ($("ov-eligible")) $("ov-eligible").textContent = String(sessionStats.eligible);
    if ($("ov-ineligible")) $("ov-ineligible").textContent = String(sessionStats.ineligible);
    if ($("ov-insufficient")) $("ov-insufficient").textContent = String(sessionStats.insufficient);
    if ($("ov-conflicts")) $("ov-conflicts").textContent = String(sessionStats.conflicts);
    if ($("ov-latency")) {
        $("ov-latency").textContent = sessionStats.lastLatencyMs === null
            ? "—"
            : `${sessionStats.lastLatencyMs} ms`;
    }
}

function renderHistory() {
    const list = $("history-list");
    if (!list) return;
    list.replaceChildren();

    if (sessionStats.history.length === 0) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "No cases analyzed in this session yet. History is session-only and never persisted automatically.";
        list.append(empty);
        return;
    }

    for (const item of sessionStats.history) {
        const row = document.createElement("div");
        row.className = "history-item";
        const info = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = `${item.case_id} — ${item.decision}`;
        const meta = document.createElement("div");
        meta.className = "muted";
        meta.textContent = `Evidence: ${item.evidence.join(", ")} · ${item.latencyMs} ms`;
        info.append(title, meta);
        row.append(info);
        list.append(row);
    }
}

function applyRoute(route) {
    const meta = ROUTES[route] || ROUTES.investigate;
    if ($("breadcrumb-section")) $("breadcrumb-section").textContent = meta.section;
    if ($("breadcrumb-current")) $("breadcrumb-current").textContent = meta.label;

    document.querySelectorAll(".sidebar-link").forEach(link => {
        link.classList.toggle("active", link.dataset.route === route);
    });

    const isWorkspaceRoute = ["investigate", "documents", "verification", "analysis", "reports"].includes(route);
    if ($("workspace")) $("workspace").hidden = !isWorkspaceRoute;
    if ($("hero-section")) $("hero-section").hidden = route !== "investigate" && route !== "overview";
    if ($("metrics-section")) $("metrics-section").hidden = route !== "investigate";
    if ($("demo-bar-section")) $("demo-bar-section").hidden = route !== "investigate";

    if ($("view-overview")) $("view-overview").hidden = route !== "overview";
    if ($("view-history")) $("view-history").hidden = route !== "history";
    if ($("view-playground")) $("view-playground").hidden = route !== "playground";
    if ($("api-docs")) $("api-docs").hidden = route !== "api-docs" && route !== "investigate";
    if ($("view-settings")) $("view-settings").hidden = route !== "settings";
    if ($("view-help")) $("view-help").hidden = route !== "help";

    if (route === "overview") updateOverviewCards();
    if (route === "history") renderHistory();

    // Close mobile drawer after navigating
    $("sidebar")?.classList.remove("mobile-open");
    $("sidebar-backdrop")?.classList.remove("visible");

    if (route === "documents") $("document-search")?.focus();
    if (route === "analysis") $("decision-label")?.focus();
    if (route === "reports") $("download-report")?.focus();
}

function resolveSystemTheme() {
    return matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyThemeMode(mode) {
    const effective = mode === "system" ? resolveSystemTheme() : mode;
    document.documentElement.dataset.theme = effective;
    if ($("theme-select")) $("theme-select").value = mode;
    if ($("theme-toggle")) {
        $("theme-toggle").textContent = effective === "dark" ? "Light mode" : "Dark mode";
    }
    try {
        localStorage.setItem("contextguard-theme", mode);
    } catch {
        // Ignore storage errors
    }
}

function initShell() {
    const shell = $("app-shell");
    const sidebar = $("sidebar");
    const backdrop = $("sidebar-backdrop");

    $("sidebar-collapse")?.addEventListener("click", () => {
        shell?.classList.toggle("sidebar-collapsed");
    });

    $("mobile-menu-btn")?.addEventListener("click", () => {
        sidebar?.classList.toggle("mobile-open");
        backdrop?.classList.toggle("visible");
    });

    backdrop?.addEventListener("click", () => {
        sidebar?.classList.remove("mobile-open");
        backdrop?.classList.remove("visible");
    });

    $("theme-select")?.addEventListener("change", event => {
        applyThemeMode(event.target.value);
    });

    $("settings-clear-workspace")?.addEventListener("click", () => {
        $("clear-workspace")?.click();
    });

    // API Playground
    const playgroundInput = $("pg-request");
    if (playgroundInput && !playgroundInput.value.trim()) {
        playgroundInput.value = JSON.stringify({
            case_id: "PG-001",
            question: "Does Asha qualify for the Nexa drive?",
            documents: [
                { id: "D1", text: "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs." },
                { id: "D2", text: "Official transcript, Asha: CGPA 7.4." },
                { id: "D3", text: "Exam cell record, Asha: no active backlogs." }
            ]
        }, null, 2);
    }

    $("pg-send")?.addEventListener("click", async () => {
        const statusEl = $("pg-status");
        const outputEl = $("pg-response");
        const latencyEl = $("pg-latency");
        try {
            const payload = JSON.parse(playgroundInput.value);
            statusEl.textContent = "Sending...";
            const t0 = performance.now();
            const result = await analyzeRequest(payload);
            const ms = Math.round(performance.now() - t0);
            statusEl.textContent = "HTTP 200 OK";
            latencyEl.textContent = `${ms} ms`;
            outputEl.textContent = JSON.stringify(result, null, 2);
        } catch (err) {
            statusEl.textContent = err.status ? `HTTP ${err.status}` : "Error";
            latencyEl.textContent = "—";
            outputEl.textContent = err.message;
        }
    });

    $("pg-copy")?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText($("pg-response").textContent || "");
        } catch {
            // Clipboard unavailable
        }
    });

    // Track real analyses performed via dashboard without altering V1 response handling
    const observer = new MutationObserver(() => {
        const raw = $("json-output")?.textContent?.trim();
        const latText = $("latency")?.textContent || "";
        if (!raw || $("result-content")?.hidden) return;
        try {
            const parsed = JSON.parse(raw);
            if (!parsed.case_id || !parsed.decision) return;
            const key = `${parsed.case_id}|${parsed.decision}|${(parsed.evidence || []).join(",")}|${latText}`;
            if (sessionStats.lastKey === key) return;
            sessionStats.lastKey = key;
            sessionStats.analyzed++;
            if (parsed.decision === "eligible") sessionStats.eligible++;
            else if (parsed.decision === "ineligible") sessionStats.ineligible++;
            else sessionStats.insufficient++;
            const msMatch = latText.match(/(\d+)/);
            const ms = msMatch ? Number(msMatch[1]) : null;
            sessionStats.lastLatencyMs = ms;
            const cCount = document.querySelectorAll("#conflict-list li").length;
            sessionStats.conflicts += cCount;
            sessionStats.history.unshift({
                case_id: parsed.case_id,
                decision: parsed.decision,
                evidence: parsed.evidence || [],
                latencyMs: ms ?? 0
            });
            updateOverviewCards();
            renderHistory();
        } catch {
            // Ignore partial JSON
        }
    });

    if ($("json-output")) {
        observer.observe($("json-output"), { childList: true, characterData: true, subtree: true });
    }

    initRouter(applyRoute);
    updateOverviewCards();
    renderHistory();
}

initShell();
