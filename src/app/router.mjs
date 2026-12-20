export const ROUTES = Object.freeze({
    investigate: { label: "New Investigation", section: "WORKSPACE" },
    overview: { label: "Overview", section: "WORKSPACE" },
    documents: { label: "Documents", section: "WORKSPACE" },
    verification: { label: "Verification", section: "WORKSPACE" },
    analysis: { label: "Analysis", section: "WORKSPACE" },
    reports: { label: "Reports", section: "WORKSPACE" },
    history: { label: "Case History", section: "WORKSPACE" },
    playground: { label: "API Playground", section: "DEVELOPERS" },
    "api-docs": { label: "API Documentation", section: "DEVELOPERS" },
    settings: { label: "Settings", section: "SYSTEM" },
    help: { label: "Help & About", section: "SYSTEM" }
});

export function getRouteFromHash(hash = window.location.hash) {
    const cleaned = String(hash || "").replace(/^#\/?/, "").trim();
    return Object.hasOwn(ROUTES, cleaned) ? cleaned : "investigate";
}

export function initRouter(onRoute) {
    const handle = () => onRoute(getRouteFromHash());
    window.addEventListener("hashchange", handle);
    handle();
    return () => window.removeEventListener("hashchange", handle);
}
