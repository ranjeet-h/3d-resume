import { test, expect } from '@playwright/test'

// A static host can answer 503 for one file during a busy moment. The game must retry it and start,
// instead of leaving a loading ring that never finishes (visitors had to reload the tab).
test('a failed startup file is retried and the loading message goes away', async({ page }) =>
{
    test.setTimeout(120_000)

    let failed = 0
    await page.route(/terrain\/terrain\.glb/, (route) =>
    {
        if(failed++ < 2)
            return route.fulfill({ status: 503, body: 'busy' })
        return route.continue()
    })

    await page.goto('/#skip')

    // Loading feedback is visible straight away
    await expect(page.locator('.js-boot')).toBeVisible()

    // The game starts anyway and the loader is removed
    await expect(page.locator('.js-boot')).toHaveCount(0, { timeout: 90_000 })
    expect(failed).toBeGreaterThanOrEqual(2)
})

test('a file that always fails shows a message and a reload button', async({ page }) =>
{
    test.setTimeout(120_000)

    await page.addInitScript(() => sessionStorage.setItem('boot-retried', '1'))
    await page.route(/terrain\/terrain\.glb/, route => route.fulfill({ status: 503, body: 'busy' }))

    await page.goto('/#skip')

    await expect(page.locator('.js-boot-text')).toContainText('could not load', { timeout: 60_000 })
    await expect(page.locator('.js-boot-reload')).toBeVisible()
})
