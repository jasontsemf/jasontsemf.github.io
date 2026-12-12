import { defineConfig } from "@playwright/test";

const externalBase = process.env.SITE_BASE_URL;

export default defineConfig({
    testDir: "./tests/browser",
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 1 : 0,
    workers: process.env.CI ? 2 : undefined,
    reporter: "list",
    use: {
        baseURL: externalBase ?? "http://127.0.0.1:4328",
        trace: "retain-on-failure",
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
            ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
            : {}
    },
    projects: [
        { name: "desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 1000 } } },
        { name: "mobile", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }
    ],
    webServer: externalBase ? undefined : {
        command: "npm run preview -- --host 127.0.0.1 --port 4328",
        url: "http://127.0.0.1:4328/projects.html",
        reuseExistingServer: !process.env.CI
    }
});
