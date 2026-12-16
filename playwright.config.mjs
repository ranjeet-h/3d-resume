import { defineConfig } from '@playwright/test'

const PORT = 5199 // not 5173, other local projects often use it
// BASE_URL=https://... runs the (read-only) specs against an already deployed build, with no local server
const REMOTE = process.env.BASE_URL

export default defineConfig({
    testDir: './tests/e2e',
    outputDir: './test-results',
    globalTeardown: './tests/e2e/teardown.mjs',
    timeout: 120_000,
    expect: { timeout: 20_000 },
    workers: 1,
    retries: 0,
    reporter: [ [ 'list' ] ],
    use: {
        baseURL: REMOTE ?? `http://127.0.0.1:${PORT}`,
        // Use the Chrome already installed on this machine, no browser download
        channel: 'chrome',
        headless: true,
        viewport: { width: 1280, height: 720 },
        screenshot: 'only-on-failure',
        video: 'off',
        trace: 'off',
        launchOptions: {
            args: [
                // Keep Chrome from writing big caches into its temp profile
                '--disk-cache-size=1',
                '--media-cache-size=1',
                '--disable-gpu-shader-disk-cache',
                '--disable-background-networking',
                '--disable-component-update',
                '--disable-sync',
                '--no-first-run',
                '--mute-audio',
                // Software rendering so it also works headless
                '--use-angle=swiftshader',
                '--enable-unsafe-swiftshader',
                '--ignore-gpu-blocklist',
            ],
        },
    },
    webServer: REMOTE ? undefined : {
        command: `npx vite --mode development --host 127.0.0.1 --port ${PORT} --strictPort --bypass-lock`,
        url: `http://127.0.0.1:${PORT}`,
        env: { VITE_GAME_PUBLIC: '1' }, // exposes window.game for the tests only
        reuseExistingServer: false, // always start our own, Playwright stops it afterwards
        timeout: 60_000,
        stdout: 'ignore',
        stderr: 'pipe',
    },
})
