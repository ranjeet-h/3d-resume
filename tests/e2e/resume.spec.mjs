import { test, expect } from '@playwright/test'

// Generic mobile-number pattern (so no real number is stored in this repo)
const PHONE_RE = /(\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/
let page
const errors = []
const badRequests = []

test.describe.configure({ mode: 'serial' })

test.beforeAll(async({ browser }) =>
{
    page = await browser.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('request', (r) =>
    {
        if(/google-analytics|googletagmanager|bruno-simon\.com/.test(r.url())) badRequests.push(r.url())
    })
    await page.goto('/')
})

test.afterAll(async() => { await page?.close() })

test('page shell is Ranjeet\'s, no phone number, no Bruno tracking', async() =>
{
    await expect(page).toHaveTitle(/^Ranjeet/)
    const html = await page.content()
    expect(PHONE_RE.test(html)).toBe(false)
    expect(html).not.toMatch(/G-JMSN30BQ5J/)
    expect(await page.locator('meta[name="description"]').getAttribute('content')).toMatch(/Ranjeet/)
})

test('game boots and starts after a key press', async() =>
{
    // Intro screen: the world is ready first, the car/physics only exist after the start key
    await page.waitForFunction(() => !!window.game, null, { timeout: 60_000, polling: 1000 })
    await page.waitForTimeout(8000)
    // Keep pressing until the intro accepts the input (it ignores keys while the world is still loading)
    for(let i = 0; i < 40; i++)
    {
        if(await page.evaluate(() => window.game.reveal.step) >= 1)
            break
        await page.keyboard.press('ArrowUp')
        await page.waitForTimeout(1500)
    }
    await page.waitForFunction(() => !!(window.game.physicalVehicle && window.game.player), null, { timeout: 90_000, polling: 1000 })
    await page.waitForTimeout(4000)
    await page.screenshot({ path: 'test-results/01-landing.png' })
    expect(errors, errors.join('\n')).toEqual([])
})

test('car drives when a key is held', async() =>
{
    // Driving input is filtered until the intro reveal is over (slow at software-render fps)
    await page.waitForFunction(() => window.game.reveal.step === 2, null, { timeout: 180_000, polling: 1000 })
    await page.waitForTimeout(3000)
    // Software rendering in headless Chrome is slow, so hold the key until it moves (max 25 s)
    const read = () => page.evaluate(() => { const p = window.game.physicalVehicle.position; return [ p.x, p.z ] })
    const fps = await page.evaluate(() => new Promise((resolve) =>
    {
        let n = 0; const t0 = performance.now()
        const tick = () => { n++; if(performance.now() - t0 > 2000) resolve(n / 2); else requestAnimationFrame(tick) }
        requestAnimationFrame(tick)
    }))
    console.log(`[info] headless software-render fps ~ ${fps.toFixed(1)}`)
    const start = await read()
    await page.keyboard.down('ArrowUp')
    await expect.poll(async() =>
    {
        const now = await read()
        return Math.hypot(now[0] - start[0], now[1] - start[1])
    }, { timeout: 25_000, intervals: [ 1000 ] }).toBeGreaterThan(1)
    await page.keyboard.up('ArrowUp')
})

test('resume data served by the game', async() =>
{
    const data = await page.evaluate(async() =>
    {
        const [ projects, lab, social, career, chapters, facts, boards ] = await Promise.all([
            import('/data/projects.js'),
            import('/data/lab.js'),
            import('/data/social.js'),
            import('/data/career.js'),
            import('/data/chapters.js'),
            import('/data/facts.js'),
            import('/data/boards.js'),
        ])
        return {
            projects: projects.default.map((p) => p.title),
            lab: lab.default.map((p) => p.title),
            social: social.default,
            career: Object.values(career.default).map((j) => j.start),
            chapters: chapters.default.map((c) => c.area),
            stats: facts.stats.map((s) => s.value),
            boards: boards.default.map((b) => b.id),
            slides: boards.scoreboardSlides.length,
            reveal: career.default.careerOnlineTeacher.role,
            all: JSON.stringify([ projects.default, lab.default, social.default, career.default, career.details, chapters.default, facts, boards.default, boards.scoreboardSlides ]),
        }
    })
    expect(data.projects).toHaveLength(5)
    expect(data.projects.join('|')).toMatch(/Narrator/)
    expect(data.lab).toHaveLength(8)
    expect(data.social.map((s) => s.name ?? s.title)).toEqual(expect.arrayContaining([ expect.stringMatching(/mail/i), expect.stringMatching(/github/i), expect.stringMatching(/linkedin/i) ]))
    expect(data.career).toHaveLength(4)
    expect(data.chapters).toEqual([ 'landing', 'career', 'projects', 'lab', 'cookie', 'achievements', 'social' ])
    expect(data.stats).toEqual([ '5.5', '1M+', '50+', '5', '19M' ])
    expect(data.boards).toEqual([ 'about', 'education', 'research', 'skills', 'moreWork', 'apps', 'sideProjects', 'hire' ])
    expect(data.slides).toBe(7)
    // At Reveal HealthTech the role is Frontend Engineer, not a lead role
    expect(data.reveal).toBe('Frontend Engineer')
    expect(data.all).not.toMatch(/\blead(s|ing)?\b|\bled\b/i)
    expect(PHONE_RE.test(data.all)).toBe(false)
})

test('menu shows my home text and credits to Bruno', async() =>
{
    await page.locator('.js-menu-trigger').click()
    await expect(page.locator('.home-content')).toContainText(/Ranjeet/)
    await page.locator('.js-navigation-item[data-name="behindTheScene"]').click()
    await expect(page.locator('.behindTheScene-content')).toContainText(/Bruno/)
    await expect(page.locator('.behindTheScene-content')).toContainText(/MIT|folio-2025/)
    const text = await page.locator('.js-menu').innerText()
    expect(PHONE_RE.test(text)).toBe(false)
    await page.screenshot({ path: 'test-results/02-menu-credits.png' })
    await page.locator('.js-menu .js-close').first().click()
})

test('map teleports to the career area, no errors, no tracking requests', async() =>
{
    await page.locator('.js-map-trigger').click()
    await page.waitForTimeout(1500)
    await page.screenshot({ path: 'test-results/03-map.png' })
    await page.mouse.click(Math.round(820 * 1280 / 1411), Math.round(411 * 720 / 840))
    // The car must end up in the career/projects area, far from the landing spot
    await expect.poll(() => page.evaluate(() => { const p = window.game.physicalVehicle.position; return Math.hypot(p.x, p.z) }), { timeout: 30_000, intervals: [ 1000 ] }).toBeGreaterThan(20)
    await page.waitForTimeout(12_000) // let the fade-in finish at software-render speed
    await page.screenshot({ path: 'test-results/04-career.png' })
    expect(errors, errors.join('\n')).toEqual([])
    expect(badRequests).toEqual([])
})

test('credits and quality governor are wired', async() =>
{
    const q = await page.evaluate(() => ({ auto: window.game.quality.autoStarted === true, max: window.game.viewport.pixelRatioMax }))
    expect(q.auto).toBe(true)
    expect(q.max).toBeLessThanOrEqual(2)
    // Removed areas must really be gone
    const areas = await page.evaluate(() => Object.keys(window.game.world.areas).filter((k) => window.game.world.areas[k] && window.game.world.areas[k].model))
    expect(areas.sort()).toEqual([ 'achievements', 'bowling', 'career', 'circuit', 'cookie', 'lab', 'landing', 'projects', 'social' ])
})
