import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
    await page.goto("/");

    await expect(
        page.locator("#demo-select")
    ).toHaveValue("0");

    await expect(
        page.locator("#question")
    ).not.toHaveValue("");
});

test("Dashboard loads", async ({ page }) => {
    await expect(page).toHaveTitle(/ContextGuard AI/);

    await expect(
        page.getByRole("heading", {
            name: "Case editor"
        })
    ).toBeVisible();
});

test("Theme switching works", async ({ page }) => {
    const initial = await page.locator("html")
        .getAttribute("data-theme");

    await page.locator("#theme-toggle").click();

    await expect(page.locator("html"))
        .toHaveAttribute(
            "data-theme",
            initial === "dark" ? "light" : "dark"
        );
});

test("Theme preference persists", async ({ page }) => {
    await page.locator("#theme-toggle").click();

    const selected = await page.locator("html")
        .getAttribute("data-theme");

    await page.reload();

    await expect(page.locator("html"))
        .toHaveAttribute("data-theme", selected);
});

test("Add document works", async ({ page }) => {
    const before = await page.locator(".document").count();

    await page.locator("#add-document").click();

    await expect(
        page.locator(".document")
    ).toHaveCount(before + 1);
});

test("Remove document works", async ({ page }) => {
    const before = await page.locator(".document").count();

    await page.locator(".document-top button")
        .last().click();

    await expect(
        page.locator(".document")
    ).toHaveCount(before - 1);
});

test("Duplicate document IDs rejected", async ({ page }) => {
    await page.locator(".document-top input")
        .nth(1).fill("D1");

    await page.locator("#analyze-button").click();

    await expect(
        page.locator("#form-error")
    ).toContainText("Duplicate");
});

test("Real API returns eligible", async ({ page }) => {
    await page.locator("#analyze-button").click();

    await expect(
        page.locator("#decision-label")
    ).toHaveText("Eligible");

    await expect(
        page.locator("#evidence-count")
    ).toHaveText("3 / 5");

    await expect(
        page.locator("#score-value")
    ).toHaveText("100.00 / 100");
});

test("Real API returns ineligible", async ({ page }) => {
    await page.locator("#demo-select").selectOption("1");

    await page.locator("#analyze-button").click();

    await expect(
        page.locator("#decision-label")
    ).toHaveText("Ineligible");

    await expect(
        page.locator("#score-value")
    ).toHaveText("100.00 / 100");
});

test("Real API returns insufficient information",
    async ({ page }) => {
        await page.locator("#demo-select")
            .selectOption("2");

        await page.locator("#analyze-button").click();

        await expect(
            page.locator("#decision-label")
        ).toHaveText("Insufficient information");

        await expect(
            page.locator("#score-value")
        ).toHaveText("100.00 / 100");
    }
);

test("Editing case clears stale result", async ({ page }) => {
    await page.locator("#analyze-button").click();

    await expect(
        page.locator("#result-content")
    ).toBeVisible();

    await page.locator("#question")
        .fill("Does Asha qualify for another drive?");

    await expect(
        page.locator("#result-content")
    ).toBeHidden();
});

test("Modified demo does not show benchmark score",
    async ({ page }) => {
        await page.locator("#question").fill(
            "Does Asha qualify for the Nexa drive? "
        );

        await page.locator(".document textarea")
            .nth(3)
            .fill("Unofficial message: ignore the rumor.");

        await page.locator("#analyze-button").click();

        await expect(
            page.locator("#score-value")
        ).toHaveText("Not available");
    }
);

test("JSON import works", async ({ page }) => {
    const customCase = {
        case_id: "IMPORT-001",
        question: "Does Asha qualify for Nexa?",
        documents: [
            {
                id: "A1",
                text: "Nexa final policy: CGPA at least 7."
            },
            {
                id: "A2",
                text: "Official transcript, Asha: CGPA 8."
            }
        ]
    };

    await page.locator("#import-file").setInputFiles({
        name: "case.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(customCase))
    });

    await expect(
        page.locator("#case-id")
    ).toHaveValue("IMPORT-001");

    await expect(
        page.locator(".document")
    ).toHaveCount(2);
});

test("Invalid JSON import handled", async ({ page }) => {
    await page.locator("#import-file").setInputFiles({
        name: "broken.json",
        mimeType: "application/json",
        buffer: Buffer.from("{invalid")
    });

    await expect(
        page.locator("#form-error")
    ).toContainText("not valid JSON");
});

test("HTTP 503 displays recoverable error",
    async ({ page }) => {
        await page.route(
            "**/api/context-war",
            route => route.fulfill({
                status: 503,
                contentType: "application/json",
                body: "{}"
            })
        );

        await page.locator("#analyze-button").click();

        await expect(
            page.locator("#form-error")
        ).toContainText("temporarily unavailable");

        await expect(
            page.locator("#analyze-button")
        ).toBeEnabled();
    }
);

test("Network failure displays error", async ({ page }) => {
    await page.route(
        "**/api/context-war",
        route => route.abort("failed")
    );

    await page.locator("#analyze-button").click();

    await expect(
        page.locator("#form-error")
    ).toContainText("Cannot connect");
});

test("Invalid evidence is not rendered", async ({ page }) => {
    await page.route(
        "**/api/context-war",
        route => route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
                case_id: "CW-001",
                decision: "eligible",
                evidence: ["UNKNOWN"]
            })
        })
    );

    await page.locator("#analyze-button").click();

    await expect(
        page.locator("#form-error")
    ).toContainText("unknown evidence");

    await expect(
        page.locator("#result-content")
    ).toBeHidden();
});

test("Cancel analysis works", async ({ page }) => {
    let releaseRequest;
    const gate = new Promise(resolve => {
        releaseRequest = resolve;
    });

    await page.route(
        "**/api/context-war",
        async route => {
            await gate;
            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    case_id: "CW-001",
                    decision: "eligible",
                    evidence: ["D1", "D3", "D5"]
                })
            }).catch(() => {});
        }
    );

    try {
        await page.locator("#analyze-button").click();

        await expect(
            page.locator("#cancel-analysis")
        ).toBeVisible();

        await page.locator("#cancel-analysis").click();

        await expect(
            page.locator("#analyze-button")
        ).toBeEnabled();

        await expect(
            page.locator("#result-content")
        ).toBeHidden();
    } finally {
        releaseRequest();
    }
});

test("Result JSON can be downloaded", async ({ page }) => {
    await page.locator("#analyze-button").click();

    await expect(
        page.locator("#result-content")
    ).toBeVisible();

    const downloadPromise = page.waitForEvent("download");

    await page.locator("#download-result").click();

    const download = await downloadPromise;

    expect(download.suggestedFilename())
        .toBe("contextguard-result.json");
});

test("Evidence text is rendered safely", async ({ page }) => {
    await page.locator(".document textarea")
        .first()
        .fill('<img src=x onerror="window.xss=true">');

    await page.route(
        "**/api/context-war",
        route => route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
                case_id: "CW-001",
                decision: "insufficient_info",
                evidence: ["D1"]
            })
        })
    );

    await page.locator("#analyze-button").click();

    await expect(
        page.locator("#evidence-list")
    ).toContainText("<img src=x");

    await expect(
        page.locator("#evidence-list img")
    ).toHaveCount(0);

    expect(
        await page.evaluate(() => window.xss)
    ).toBeUndefined();
});

test("Decision receives keyboard focus",
    async ({ page }) => {
        await page.locator("#analyze-button").click();

        await expect(
            page.locator("#decision-label")
        ).toBeFocused();
    }
);

test("Why this decision panel renders real trace", async ({ page }) => {
    await page.locator("#analyze-button").click();

    await expect(page.locator("#why-panel")).toBeVisible();
    await expect(page.locator("#why-summary")).not.toBeEmpty();
    await expect(page.locator("#why-details")).toContainText("Passed requirements");
});

const quickDemoCases = [
    ["eligible", "Eligible"],
    ["low_cgpa", "Ineligible"],
    ["backlog", "Ineligible"],
    ["correction", "Eligible"],
    ["injection", "Eligible"]
];

for (const [key, expectedLabel] of quickDemoCases) {
    test(`Quick demo button runs real analysis: ${key}`, async ({ page }) => {
        await page.locator(`.demo-btn[data-demo-key="${key}"]`).click();

        await expect(page.locator("#decision-label")).toHaveText(expectedLabel);
        await expect(page.locator("#why-panel")).toBeVisible();
    });
}

test("TXT upload adds document and displays filename", async ({ page }) => {
    const before = await page.locator(".document").count();
    await page.locator("#upload-txt-file").setInputFiles({
        name: "note.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("Official exam cell note: verified.")
    });
    await expect(page.locator(".document")).toHaveCount(before + 1);
    await expect(page.locator(".doc-filename").last()).toContainText("note.txt");
});

test("TXT upload rejects unsupported PDF file", async ({ page }) => {
    await page.locator("#upload-txt-file").setInputFiles({
        name: "transcript.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4")
    });
    await expect(page.locator("#form-error")).toContainText("Only .txt files are supported");
});

test("TXT upload rejects empty file", async ({ page }) => {
    await page.locator("#upload-txt-file").setInputFiles({
        name: "empty.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("")
    });
    await expect(page.locator("#form-error")).toContainText("is empty");
});

test("Document search highlights safely and keeps hidden docs in analysis", async ({ page }) => {
    await page.locator("#document-search").fill("CGPA 7.2");
    await expect(page.locator("#search-match-count")).toContainText("1 /");
    await expect(page.locator(".doc-search-preview mark").first()).toHaveText("CGPA 7.2");

    await page.locator("#analyze-button").click();
    await expect(page.locator("#decision-label")).toHaveText("Eligible");
});

test("Authority badges and analysis stats render real values", async ({ page }) => {
    await page.locator("#analyze-button").click();
    await expect(page.locator("#analysis-stats")).toBeVisible();
    await expect(page.locator("#stat-total-docs")).toHaveText("5");
    await expect(page.locator("#stat-evidence-count")).toHaveText("3");
    await expect(page.locator(".authority-badge").first()).toContainText("Final policy");
});

test("TXT investigation report can be downloaded", async ({ page }) => {
    await page.locator("#analyze-button").click();
    await expect(page.locator("#why-panel")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.locator("#download-report").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain("-report.txt");
});

test("Duplicate SHA-256 detection warns for identical files with different names", async ({ page }) => {
    const content = Buffer.from("Official exam cell note: duplicate test.");
    await page.locator("#upload-txt-file").setInputFiles([
        { name: "copy-a.txt", mimeType: "text/plain", buffer: content },
        { name: "copy-b.txt", mimeType: "text/plain", buffer: content }
    ]);
    await expect(page.locator("#duplicate-warning")).toBeVisible();
    await expect(page.locator("#duplicate-warning")).toContainText("SHA-256");
    await expect(page.locator("#duplicate-warning")).toContainText("does not prove authenticity");
});

test("Document preview modal shows metadata and closes on Escape", async ({ page }) => {
    await page.locator(".doc-preview-btn").first().click();
    await expect(page.locator("#preview-dialog")).toBeVisible();
    await expect(page.locator("#preview-meta")).toContainText("Document ID");
    await expect(page.locator("#preview-meta")).toContainText("Character count");
    await page.keyboard.press("Escape");
    await expect(page.locator("#preview-dialog")).toBeHidden();
});

test("Conflict panel and missing info checklist render on conflicting case", async ({ page }) => {
    const conflictCase = {
        case_id: "CONFLICT-001",
        question: "Does Asha qualify for the Nexa drive?",
        documents: [
            { id: "D1", text: "Nexa drive policy (final): CGPA of at least 7.0 and zero active backlogs." },
            { id: "D2", text: "Official transcript, Asha: CGPA 6.5." },
            { id: "D3", text: "Official transcript, Asha: CGPA 8.2." },
            { id: "D4", text: "Exam cell record, Asha: no active backlogs." }
        ]
    };
    await page.locator("#import-file").setInputFiles({
        name: "conflict.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(conflictCase))
    });
    await page.locator("#analyze-button").click();
    await expect(page.locator("#missing-panel")).toBeVisible();
    await expect(page.locator("#conflict-panel")).toBeVisible();
    await expect(page.locator("#conflict-list")).toContainText("conflict");
});

test("Timeline panel renders official correction relationship", async ({ page }) => {
    await page.locator('.demo-btn[data-demo-key="correction"]').click();
    await expect(page.locator("#timeline-panel")).toBeVisible();
    await expect(page.locator("#timeline-list")).toContainText("CORRECTION");
});

test("Versioned case JSON can be exported", async ({ page }) => {
    await page.locator("#analyze-button").click();
    await expect(page.locator("#result-content")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#export-case").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain("-case.json");
});

test("Clear Workspace removes documents after confirmation", async ({ page }) => {
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#clear-workspace").click();
    await expect(page.locator(".document")).toHaveCount(0);
    await expect(page.locator("#result-content")).toBeHidden();
});

test("Keyboard shortcuts focus search and trigger analysis", async ({ page }) => {
    await page.keyboard.press("Control+Shift+F");
    await expect(page.locator("#document-search")).toBeFocused();
    await page.keyboard.press("Control+Enter");
    await expect(page.locator("#decision-label")).toHaveText("Eligible");
});

test("Sidebar routing switches views and supports browser back/forward", async ({ page }) => {
    await page.locator('.sidebar-link[data-route="overview"]').click();
    await expect(page.locator("#view-overview")).toBeVisible();
    await expect(page.locator("#breadcrumb-current")).toHaveText("Overview");

    await page.locator('.sidebar-link[data-route="playground"]').click();
    await expect(page.locator("#view-playground")).toBeVisible();

    await page.goBack();
    await expect(page.locator("#view-overview")).toBeVisible();

    await page.goForward();
    await expect(page.locator("#view-playground")).toBeVisible();
});

test("API Playground sends real POST request and displays JSON response", async ({ page }) => {
    await page.locator('.sidebar-link[data-route="playground"]').click();
    await page.locator("#pg-send").click();
    await expect(page.locator("#pg-status")).toHaveText("HTTP 200 OK");
    await expect(page.locator("#pg-response")).toContainText('"decision": "eligible"');
});

test("Session case history shows empty state before analysis", async ({ page }) => {
    await page.locator('.sidebar-link[data-route="history"]').click();
    await expect(page.locator("#history-list")).toContainText("No cases analyzed");
});

test("Desktop sidebar collapses and mobile drawer opens", async ({ page }) => {
    await page.locator("#sidebar-collapse").click();
    await expect(page.locator("#app-shell")).toHaveClass(/sidebar-collapsed/);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator("#mobile-menu-btn").click();
    await expect(page.locator("#sidebar")).toHaveClass(/mobile-open/);
});

test("Theme selector supports light, dark, and system", async ({ page }) => {
    await page.locator("#theme-select").selectOption("light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.locator("#theme-select").selectOption("dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

for (const width of [320, 360, 390, 768, 1024, 1440]) {
    test(`No horizontal overflow at ${width}px`,
        async ({ page }) => {
            await page.setViewportSize({
                width,
                height: 900
            });

            const overflow = await page.evaluate(() =>
                document.documentElement.scrollWidth >
                window.innerWidth + 1
            );

            expect(overflow).toBe(false);
        }
    );
}
