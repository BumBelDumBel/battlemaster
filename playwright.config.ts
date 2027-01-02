import { defineConfig } from '@playwright/test';

// Not 4190, which Firefox blocks because it is reserved for another service.
const APP_PORT = 4183;
const isCi = Boolean(process.env.CI);

export default defineConfig({
    testDir: 'e2e',
    fullyParallel: true,
    // Every test runs a host and several players, so more workers would only slow each other down.
    workers: isCi ? 2 : 6,
    retries: isCi ? 1 : 0,
    forbidOnly: isCi,
    timeout: 90_000,
    expect: { timeout: 10_000 },
    reporter: isCi ? [['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: `http://127.0.0.1:${APP_PORT}`,
        viewport: { width: 1600, height: 900 },
        actionTimeout: 15_000,
        // Recording every test takes time. On GitHub, a failed test is repeated anyway.
        trace: isCi ? 'on-first-retry' : 'retain-on-failure',
    },
    projects: [
        {
            // Maps and effects are drawn without a graphics card there. Several of these tests at the same time
            // are too much, so that single clicks take too long.
            name: 'graphics',
            grep: /@graphics/,
            ...(isCi && { workers: 1 }),
        },
        { name: 'app', grepInvert: /@graphics/ },
    ],
    webServer: [
        {
            // The real build instead of the dev server, so that the content security policy is tested too.
            command: `npx vite build --mode e2e --outDir dist-e2e --logLevel warn && npx vite preview --outDir dist-e2e --port ${APP_PORT} --strictPort`,
            url: `http://127.0.0.1:${APP_PORT}`,
            reuseExistingServer: false,
        },
        {
            command: 'node scripts/peer-server.mjs',
            url: 'http://localhost:9100',
            reuseExistingServer: !isCi,
        },
    ],
});
