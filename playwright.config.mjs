import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "./tests/ui",

    fullyParallel: false,

    workers: 1,

    retries: 0,

    timeout: 45000,

    reporter: [
        ["list"],
        ["html", { open: "never" }]
    ],

    use: {
        baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:8888",

        browserName: "chromium",

        headless: true,

        viewport: {
            width: 1440,
            height: 900
        },

        screenshot: "only-on-failure",

        trace: "retain-on-failure"
    }
});
