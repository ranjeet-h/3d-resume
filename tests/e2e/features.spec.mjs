import { test, expect } from '@playwright/test'
import fs from 'node:fs'

// The resume features built on top of the world: plain /resume/ page, chapter guide (gates, trail, start sign),
// skills forge, project decals, social props, resume passport tab, milestones, auto tour, lite mode, a11y basics.
// Screenshots go to test-results/features/ and are meant to be looked at.

const PHONE_RE = /(\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/
const OUT = 'test-results/features'
let page
let shot = 0
const errors = []

test.describe.configure({ mode: 'serial' })
test.setTimeout(600_000)

const snap = async(name) =>
{
    const file = `${OUT}/${String(++shot).padStart(2, '0')}-${name}.png`
    await page.screenshot({ path: file })
    expect(fs.statSync(file).size, `${name} screenshot should not be blank`).toBeGreaterThan(40_000)
}

const goTo = async(x, z, wait = 8000) =>
{
    await page.evaluate(([ x, z ]) =>
    {
        const game = window.game
        game.physicalVehicle.moveTo(new game.player.position.constructor(x, 2, z), 0)
        game.view.focusPoint.magnet.active = false
        game.view.focusPoint.isTracking = true
    }, [ x, z ])
    await page.waitForTimeout(wait)
}

test.beforeAll(async({ browser }) =>
{
    test.setTimeout(480_000)
    fs.rmSync(OUT, { recursive: true, force: true })
    fs.mkdirSync(OUT, { recursive: true })

    page = await browser.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => { if(m.type() === 'error') errors.push(m.text()) })
    await page.goto('/')

    await page.waitForFunction(() => !!window.game, null, { timeout: 60_000, polling: 1000 })
    await page.waitForTimeout(8000)
    for(let i = 0; i < 40; i++)
    {
        if(await page.evaluate(() => window.game.reveal.step) >= 1)
            break
        await page.keyboard.press('ArrowUp')
        await page.waitForTimeout(1500)
    }
    await page.waitForFunction(() => window.game.reveal.step === 2, null, { timeout: 240_000, polling: 1000 })
    await page.waitForTimeout(6000)
    await page.addStyleTag({ content: '.js-notifications { display: none !important }' })
    await page.evaluate(() => { window.game.chapters.reset(); window.game.achievements.reset() })
    await page.waitForTimeout(3000)
    await page.waitForFunction(() => window.game.overlay.progress.value < 0.01 && window.game.player.state === 1, null, { timeout: 120_000, polling: 1000 })
    await page.waitForTimeout(3000)
})

test.afterAll(async() => { await page?.close() })

test('/resume/ is a real page: content, links, PDF, no phone number', async({ request }) =>
{
    const response = await request.get('/resume/index.html')
    expect(response.ok()).toBe(true)
    const html = await response.text()
    expect(html).toMatch(/Ranjeet Harishchandre/)
    expect(html).toMatch(/Frontend Engineer/)
    expect(html).toMatch(/mailto:ranjeetharishchandre@gmail\.com/)
    expect(html).toMatch(/Ranjeet-Harishchandre-Resume\.pdf/)
    expect(html).toMatch(/application\/ld\+json/)
    expect(PHONE_RE.test(html)).toBe(false)
    expect(html).not.toMatch(/\b(leads?|led|leading) (the )?(frontend|front-end)/i)

    const pdf = await request.get('/resume/Ranjeet-Harishchandre-Resume.pdf')
    expect(pdf.ok()).toBe(true)
    expect(pdf.headers()['content-type']).toMatch(/pdf/)

    const notFound = fs.readFileSync('static/404.html', 'utf8')
    expect(notFound).toMatch(/Wrong turn/)
    expect(PHONE_RE.test(notFound)).toBe(false)
})

test('skip link and accessible names', async() =>
{
    const link = page.locator('a.skip-game')
    await expect(link).toHaveAttribute('href', './resume/')
    await expect(page.locator('.js-menu-trigger')).toHaveAttribute('aria-label', /menu/i)
    await expect(page.locator('.js-map-trigger')).toHaveAttribute('aria-label', /map/i)
    await expect(page.locator('canvas.js-canvas')).toHaveAttribute('aria-label', /3D resume/)
    const unnamed = await page.evaluate(() => [ ...document.querySelectorAll('.js-navigation-item') ].filter(item => !item.getAttribute('aria-label')).length)
    expect(unnamed).toBe(0)
})

test('chapter guide: start sign and trail toward the next chapter', async() =>
{
    const info = await page.evaluate(() =>
    {
        const guide = window.game.world.chapterGuide
        return { gates: guide.gates ? guide.gates.length : 0, hasSign: !!guide.startSign, legs: guide.legs?.length ?? guide.trail?.length ?? null }
    })
    expect(info.gates, 'the purple gate arches were removed').toBe(0)
    expect(info.hasSign).toBe(true)
    await goTo(43, 35, 7000)
    await snap('start-sign-and-trail')
})

test('skills forge: counter, token, rack, persisted progress', async() =>
{
    await page.evaluate(() => localStorage.removeItem('ranjeetSkillsForged'))
    await goTo(11, 33, 7000)
    const before = await page.evaluate(() => window.game.world.areas.cookie.skillForge.forged)
    await page.evaluate(() => window.game.world.areas.cookie.skillForge.forge())
    await page.waitForTimeout(3000)
    const after = await page.evaluate(() => ({ forged: window.game.world.areas.cookie.skillForge.forged, tokens: window.game.world.areas.cookie.skillForge.tokens.length, total: window.game.world.areas.cookie.skillForge.total, stored: localStorage.getItem('ranjeetSkillsForged') }))
    expect(after.forged).toBe(before + 1)
    expect(after.tokens).toBeGreaterThan(0)
    expect(after.total).toBe(37)
    expect(after.stored).toBe(String(after.forged))
    for(let i = 0; i < 4; i++)
        await page.evaluate(() => window.game.world.areas.cookie.skillForge.forge())
    await page.waitForTimeout(5000)
    await snap('skills-forge')

    // The Skills board must not stand on the forge's interaction point or on the landing zone of the tokens
    const distance = await page.evaluate(() => { const p = window.game.world.signBoards.byId.get('skills').group.position; return Math.hypot(p.x - 10.5, p.z - 34.5) })
    expect(distance).toBeGreaterThan(5)
})

test('project decals: 5 flat discs painted on the pavement, driving over one selects the project', async() =>
{
    const info = await page.evaluate(() => { const d = window.game.world.areas.projects.decals; return { count: d.items.length, flat: d.items.every(item => Math.abs(item.mesh.rotation.x + Math.PI / 2) < 1e-6) } })
    expect(info.count).toBe(5)
    expect(info.flat, 'decals must lie flat on the ground, nothing may block the road').toBe(true)
    const target = await page.evaluate(() => { const item = window.game.world.areas.projects.decals.items[3]; return [ item.position.x, item.position.z ] })
    await goTo(target[0], target[1], 7000)
    const index = await page.evaluate(() => window.game.world.areas.projects.navigation.index)
    expect(index).toBe(3)
    await snap('project-decals')
})

test('distinctions table is hidden in the projects area', async() =>
{
    const hidden = await page.evaluate(() => window.game.world.areas.projects.distinctionsHidden)
    expect(hidden).toBe(true)
})

test('social area: PDF, page, globe, paper and booth props next to Mail, GitHub, LinkedIn', async() =>
{
    const info = await page.evaluate(() => ({ props: window.game.world.areas.social.props.length, links: window.game.world.areas.social.links?.length }))
    expect(info.props).toBeGreaterThanOrEqual(5)
    await goTo(25.9, -14.5, 7000)
    await snap('social-props')
})

test('GitHub contribution wall exists and uses the snapshot', async() =>
{
    const wall = await page.evaluate(() => { const w = window.game.world.githubWall; return { visible: w.group.visible, children: w.group.children.length } })
    expect(wall.visible).toBe(true)
    expect(wall.children).toBeGreaterThanOrEqual(3)
    await goTo(68.5, 30.5, 7000)
    await snap('github-wall')
})

test('career lap: five flat plates on the circuit top straight, clear of the cones and the barriers', async() =>
{
    const plates = await page.evaluate(() => window.game.world.circuitTimeline.group.children.map(m => ({ x: m.position.x, y: m.position.y, z: m.position.z })))
    expect(plates).toHaveLength(5)
    for(const plate of plates)
    {
        expect(plate.z).toBeGreaterThan(-79.2) // Above the cones (z -80.4, half size 0.8)
        expect(plate.z).toBeLessThan(-76.2)    // Inside the road edge (z -75.4)
        expect(plate.x).toBeGreaterThan(4)     // After the barriers at x 2.3
        expect(plate.x).toBeLessThan(39)       // Before the corner kerb
        expect(plate.y).toBeLessThan(0.1)      // Flat on the asphalt
    }
    expect(await page.evaluate(() => window.game.world.circuitTimeline.group.visible)).toBe(true)
    await goTo(20, -80, 7000)
    await snap('circuit-career-lap')
})

test('resume passport tab and milestone achievements', async() =>
{
    await page.evaluate(() => window.game.menu.open('resume'))
    await page.waitForTimeout(2500)
    await expect(page.locator('.resume-content .stamp')).toHaveCount(7)
    await expect(page.locator('.resume-content')).toContainText('Resume passport')
    await expect(page.locator('.resume-content .skill-list li')).toHaveCount(37)
    await expect(page.locator('.resume-content a[href$="Ranjeet-Harishchandre-Resume.pdf"]')).toBeVisible()
    await snap('resume-passport')

    const groups = await page.evaluate(() => [ 'chapters', 'jobs', 'projects', 'lab', 'boards', 'numbers', 'skills', 'contact', 'tour' ].map(name => !!window.game.achievements.groups.get(name)))
    expect(groups.every(Boolean)).toBe(true)

    await page.evaluate(() => window.game.menu.open('achievements'))
    await page.waitForTimeout(2500)
    await snap('milestones')
    await page.evaluate(() => window.game.menu.close())
    await page.waitForTimeout(1500)
})

test('circuit tab shows a local personal best, no offline warning', async() =>
{
    const text = await page.evaluate(() => document.querySelector('.circuit-content').innerText)
    expect(text).toMatch(/Personal best/i)
    expect(text).not.toMatch(/offline/i)
})

test('lite mode flag and options row for the tour', async() =>
{
    const info = await page.evaluate(() => ({ lite: typeof window.game.quality.isLite, tourRow: !!document.querySelector('.js-options-tour') }))
    expect(info.lite).toBe('boolean')
    expect(info.tourRow).toBe(true)
})

test('auto tour: drives, can skip ahead, any driving key hands the wheel back, no distance counted', async() =>
{
    await page.evaluate(() => window.game.chapters.reset())
    await page.waitForTimeout(3000)
    await page.waitForFunction(() => window.game.overlay.progress.value < 0.01 && window.game.player.state === 1, null, { timeout: 120_000, polling: 1000 })

    const distanceBefore = await page.evaluate(() => window.game.player.distanceDriven.value)
    await page.keyboard.press('KeyP')
    await page.waitForFunction(() => window.game.autopilot.active, null, { timeout: 20_000, polling: 500 })
    await expect(page.locator('.tour')).toBeVisible()
    await snap('tour-caption')

    // It really drives: parks at the landing for the first caption, then leaves by itself (slow at software-render fps)
    const read = () => page.evaluate(() => { const p = window.game.physicalVehicle.position; return [ p.x, p.z ] })
    const start = await read()
    await page.waitForFunction(() => window.game.autopilot.state.stop === 1, null, { timeout: 120_000, polling: 1000 })
    await page.waitForFunction(([ x, z ]) => { const p = window.game.physicalVehicle.position; return Math.hypot(p.x - x, p.z - z) > 3 }, start, { timeout: 120_000, polling: 1000 })
    await snap('tour-driving')

    // Skip ahead goes to the next stop (teleport to the start of that leg)
    await page.locator('.js-tour-next').click()
    await page.waitForFunction(() => window.game.autopilot.state.stop === 2, null, { timeout: 20_000, polling: 500 })

    // Pause freezes it
    await page.keyboard.press('Space')
    expect(await page.evaluate(() => window.game.autopilot.paused)).toBe(true)
    await page.keyboard.press('Space')

    // A driving key takes over
    await page.keyboard.press('ArrowLeft')
    await page.waitForFunction(() => !window.game.autopilot.active, null, { timeout: 10_000, polling: 500 })
    await expect(page.locator('.tour')).toBeHidden()

    const distanceAfter = await page.evaluate(() => window.game.player.distanceDriven.value)
    expect(distanceAfter - distanceBefore, 'tour driving must not count as distance driven').toBeLessThan(15)
})

test('no console errors from the new features', async() =>
{
    expect(errors, errors.join('\n')).toEqual([])
})
