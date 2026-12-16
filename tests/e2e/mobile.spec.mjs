import { test, expect, devices } from '@playwright/test'

// Phone layout: no horizontal scroll, menu fits the screen, game starts with a tap
const { defaultBrowserType, ...phone } = devices['iPhone 13']

test.use({ ...phone, channel: 'chrome' })

test('phone: starts, menu fits the screen, nothing overflows', async({ page }) =>
{
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto('/')
    await page.waitForFunction(() => !!window.game, null, { timeout: 60_000, polling: 1000 })
    await page.waitForTimeout(10_000)

    // Start the game: keep pressing Enter until the intro hands over to wandering mode
    await expect.poll(async() =>
    {
        await page.keyboard.press('Enter')
        await page.keyboard.press('ArrowUp')
        return page.evaluate(() => document.documentElement.className.includes('input-filter-wandering'))
    }, { timeout: 90_000, intervals: [ 2000 ] }).toBe(true)
    await page.waitForTimeout(3000)
    await page.screenshot({ path: 'test-results/m1-started.png' })

    await page.locator('.js-menu-trigger').tap()
    await page.waitForTimeout(2500)
    await page.screenshot({ path: 'test-results/m2-menu.png' })

    const overflow = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth - window.innerWidth,
        body: document.body.scrollWidth - window.innerWidth,
        menu: (() => { const r = document.querySelector('.js-menu').getBoundingClientRect(); return { l: r.left, r: r.right, w: window.innerWidth } })(),
    }))
    expect(overflow.doc).toBeLessThanOrEqual(1)
    expect(overflow.body).toBeLessThanOrEqual(1)
    expect(overflow.menu.l).toBeGreaterThanOrEqual(-1)
    expect(overflow.menu.r).toBeLessThanOrEqual(overflow.menu.w + 1)
    expect(errors, errors.join('\n')).toEqual([])
})
