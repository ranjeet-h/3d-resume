import { test, expect } from '@playwright/test'
import fs from 'node:fs'

// Visual tour of every resume element in the world: teleports the car next to each one, takes a screenshot
// (test-results/visual/NN-name.png) and checks the content with code (text really drawn, data matches).
// Screenshots are meant to be looked at, the asserts catch blank or missing elements.

const OUT = 'test-results/visual'
const FAST = process.env.E2E_FAST === '1'
let page
let shot = 0
const errors = []
const settle = (ms) => page.waitForTimeout(FAST ? Math.min(ms, 650) : ms)
const renderFrames = async() => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))

test.describe.configure({ mode: 'serial' })
test.setTimeout(600_000)

const snap = async(name) =>
{
    const file = `${OUT}/${String(++shot).padStart(2, '0')}-${name}.png`
    await page.screenshot({ path: file })
    expect(fs.statSync(file).size, `${name} screenshot should not be blank`).toBeGreaterThan(40_000)
    return file
}

// Put the car at x, z and wait for the camera to settle (software rendering is slow, about 2 fps).
// `focus` = [x, z] points the camera at something else than the car (a board is easier to read centred).
const goTo = async(x, z, wait = 9000, focus = null) =>
{
    await page.evaluate(([ x, z, focus ]) =>
    {
        const game = window.game
        game.physicalVehicle.moveTo(new game.player.position.constructor(x, 2, z), 0)
        game.view.focusPoint.magnet.active = false
        game.view.focusPoint.isTracking = !focus
        if(focus)
            game.view.focusPoint.position.set(focus[0], 0, focus[1])
    }, [ x, z, focus ])
    await settle(wait)
}

// Teleport to the respawn point in front of a board (board-<id>) or of the plaza (impactPlaza), camera on the board
const goToRespawn = async(name, wait = 9000, focus = null) =>
{
    const point = await page.evaluate((name) => { const p = window.game.respawns.getByName(name).position; return [ p.x, p.z ] }, name)
    if(!focus && name.startsWith('board-'))
    {
        const board = await page.evaluate((id) => { const p = window.game.world.signBoards.byId.get(id).group.position; return [ p.x, p.z ] }, name.slice(6))
        focus = [ board[0] + 1.6, board[1] + 1.6 ]
    }
    await goTo(point[0], point[1], wait, focus)
}

// Share of bright pixels in the title area of a board card (white title on the dark card)
const textRatio = (id) => page.evaluate((id) =>
{
    const board = window.game.world.signBoards.byId.get(id)
    const { width, height } = board.canvas
    const data = board.context.getImageData(0, 0, width, height).data
    let brightPixels = 0
    let regionPixels = 0
    for(let y = 110; y < Math.min(height, 180); y++)
    {
        for(let x = 52; x < width - 300; x++)
        {
            const i = (y * width + x) * 4
            const [ red, green, blue ] = data.subarray(i, i + 3)
            regionPixels++
            if(red > 200 && green > 200 && blue > 200)
                brightPixels++
        }
    }
    return brightPixels / regionPixels
}, id)

const setPage = (id, index) => page.evaluate(([ id, index ]) =>
{
    const board = window.game.world.signBoards.byId.get(id)
    board.pageDuration = 1e9 // stop the automatic page turning while we look
    board.setPage(index)
}, [ id, index ])

test.beforeAll(async({ browser }) =>
{
    test.setTimeout(480_000) // the intro reveal is slow at software-render fps
    fs.rmSync(OUT, { recursive: true, force: true })
    fs.mkdirSync(OUT, { recursive: true })

    page = await browser.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => { if(m.type() === 'error') errors.push(m.text()) })
    await page.goto('/')

    await page.waitForFunction(() => !!window.game, null, { timeout: 60_000, polling: 1000 })
    await settle(8000)
    // Keep pressing until the intro accepts the input (it ignores keys while the world is still loading)
    for(let i = 0; i < 40; i++)
    {
        if(await page.evaluate(() => window.game.reveal.step) >= 1)
            break
        await page.keyboard.press('ArrowUp')
        await settle(1500)
    }
    await page.waitForFunction(() => !!(window.game.physicalVehicle && window.game.player && window.game.world.signBoards), null, { timeout: 90_000, polling: 1000 })
    // Wait for the intro reveal to be completely over (slow at software-render fps), else shots are dark and dithered
    await page.waitForFunction(() => window.game.reveal.step === 2, null, { timeout: 180_000, polling: 1000 })
    await settle(6000)
    // Toasts would cover the top of the shots (the chapter HUD pill is separate and stays)
    await page.addStyleTag({ content: '.js-notifications { display: none !important }' })
    // Fresh progress (localStorage is per origin)
    await page.evaluate(() => window.game.chapters.reset())
    // reset() respawns the car behind the dither overlay, slow at 2 fps: wait until it is completely gone, else it also
    // moves the car back to the start after a teleport
    await settle(3000)
    await page.waitForFunction(() => window.game.overlay.progress.value < 0.01 && window.game.player.state === 1, null, { timeout: 120_000, polling: 1000 })
    await settle(4000)
})

test.afterAll(async() => { await page?.close() })

test('chapter HUD, list and beacon', async() =>
{
    await expect(page.locator('.chapters .pill')).toBeVisible()
    await snap('hud-pill')

    await page.locator('.chapters .pill').click()
    await expect(page.locator('.chapters .row')).toHaveCount(7)
    await settle(1500)
    await snap('hud-chapter-list')
    await page.locator('.chapters .pill').click()

    const beacon = await page.evaluate(() => ({ visible: window.game.chapters.beacon.group.visible, target: window.game.chapters.beacon.targetId }))
    expect(beacon.visible).toBe(true)
    expect(beacon.target).toBe('journey')
})

test('about board (landing), all pages', async() =>
{
    await goToRespawn('board-about')
    for(let i = 0; i < 3; i++)
    {
        await setPage('about', i)
        await settle(2500)
        expect(await textRatio('about'), `about page ${i} has text`).toBeGreaterThan(0.004)
        await snap(`about-page-${i + 1}`)
    }
})

test('first frame: every board that is on screen is fully visible and none covers the RANJEET letters', async() =>
{
    // The view the player gets right after the intro: car at the spawn point, camera on it
    await goTo(39.6, 37.8, 9000)

    const result = await page.evaluate(() =>
    {
        const game = window.game
        const THREE = game.player.position.constructor
        const camera = game.view.camera
        camera.updateMatrixWorld(true)

        // Screen rectangle (0..1) of a set of world points
        const project = (points) =>
        {
            const r = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
            for(const p of points)
            {
                const v = new THREE(p[0], p[1], p[2]).project(camera)
                r.minX = Math.min(r.minX, v.x * 0.5 + 0.5)
                r.maxX = Math.max(r.maxX, v.x * 0.5 + 0.5)
                r.minY = Math.min(r.minY, 0.5 - v.y * 0.5)
                r.maxY = Math.max(r.maxY, 0.5 - v.y * 0.5)
            }
            return r
        }

        // Board: ~5.2 wide along (1,0,-1)/sqrt2, 3.4 tall including the title plank
        const corners = (cx, cz, halfWidth, height) =>
        {
            const dx = Math.SQRT1_2 * halfWidth
            const points = []
            for(const side of [ -1, 1 ])
                for(const y of [ 0, height ])
                    points.push([ cx + side * dx, y, cz - side * dx ])
            return points
        }

        const letters = [ ...game.world.areas.landing.references.items.get('letters') ].filter(l => l.visible)
        const lettersRect = project(letters.flatMap(l => corners(l.position.x, l.position.z, 0.7, 1.5)))

        const boards = game.world.signBoards.items.map(board =>
        {
            const r = project(corners(board.group.position.x, board.group.position.z, 2.7, 3.4))
            const onScreen = r.maxX > 0 && r.minX < 1 && r.maxY > 0 && r.minY < 1
            const fullyInside = r.minX >= 0.01 && r.maxX <= 0.99 && r.minY >= 0.01 && r.maxY <= 0.99
            const overlapsLetters = r.minX < lettersRect.maxX && r.maxX > lettersRect.minX && r.minY < lettersRect.maxY && r.maxY > lettersRect.minY
            return { id: board.id, onScreen, fullyInside, overlapsLetters, rect: r }
        })
        return { boards, lettersRect }
    })

    // About must be in the first frame, whole, and off the name
    const about = result.boards.find(b => b.id === 'about')
    expect(about.fullyInside, `about board is fully inside the first frame ${JSON.stringify(about.rect)}`).toBe(true)
    expect(about.overlapsLetters, 'about board does not cover the name').toBe(false)
    for(const board of result.boards.filter(b => b.onScreen))
    {
        expect(board.overlapsLetters, `${board.id} does not cover the name`).toBe(false)
    }
    await snap('first-frame')
})

test('career job boards, all four jobs', async() =>
{
    const jobs = await page.evaluate(() => window.game.world.areas.career.boards.items.map((b) => ({ title: b.instance.content.title, z: b.centerZ, x: b.instance.mesh.position.x })))
    expect(jobs.map((j) => j.title).sort()).toEqual([ 'Recruiterflow', 'Reveal HealthTech', 'Stackera', 'Zealit Solutions' ])

    for(const job of jobs)
    {
        await goTo(27.06, job.z, 12_000, [ job.x + 1.6, job.z + 5.3 ])
        const active = await page.evaluate(() => window.game.world.areas.career.boards.active?.instance.content.title)
        expect(active, `board shown for ${job.title}`).toBe(job.title)
        await settle(1500)
        await snap(`career-${job.title.toLowerCase().replace(/[^a-z]+/g, '-')}`)
    }
})

test('more work board (projects), all pages', async() =>
{
    await goToRespawn('board-moreWork')
    const count = await page.evaluate(() => window.game.world.signBoards.byId.get('moreWork').pages.length)
    expect(count).toBe(6)
    for(let i = 0; i < count; i++)
    {
        await setPage('moreWork', i)
        await settle(2500)
        expect(await textRatio('moreWork'), `moreWork page ${i} has text`).toBeGreaterThan(0.004)
        await snap(`more-work-page-${i + 1}`)
    }
})

for(const [ id, label, expected, titles ] of [
    [ 'apps', 'apps and tools board', 8, [ 'GID-128', 'rh-mi-icon-data' ] ],
    [ 'sideProjects', 'side projects board', 8, [] ],
])
{
    test(`${label}, every project page`, async() =>
    {
        await goToRespawn(`board-${id}`)
        const count = await page.evaluate((id) => window.game.world.signBoards.byId.get(id).pages.length, id)
        expect(count).toBe(expected)
        const pageTitles = await page.evaluate((id) => window.game.world.signBoards.byId.get(id).pages.map((item) => item.title), id)
        for(const title of titles)
            expect(pageTitles).toContain(title)
        for(let i = 0; i < count; i++)
        {
            await setPage(id, i)
            await settle(2500)
            expect(await textRatio(id), `${id} page ${i} has text`).toBeGreaterThan(0.003)
            await snap(`${id}-page-${i + 1}`)
        }
    })
}

test('skills board, all four categories', async() =>
{
    await goToRespawn('board-skills')
    for(let i = 0; i < 4; i++)
    {
        await setPage('skills', i)
        await settle(2500)
        expect(await textRatio('skills'), `skills page ${i} has text`).toBeGreaterThan(0.003)
        await snap(`skills-page-${i + 1}`)
    }
})

test('impact plaza: numerals, education and research', async() =>
{
    await goToRespawn('impactPlaza', 12_000, [ 65.5, 27.5 ])
    const numerals = await page.evaluate(() => window.game.world.impactPlaza.monuments.map((m) => ({ value: m.stat.value })))
    expect(numerals.map((n) => n.value)).toEqual([ '5.5', '1M+', '50+', '5', '19M' ])
    // The pop animation runs on gsap time, which is slowed down at software-render fps: wait for it
    await expect.poll(() => page.evaluate(() => window.game.world.impactPlaza.monuments.every((m) => m.number.scale.x > 0.5)), { timeout: 90_000, intervals: [ 2000 ] }).toBe(true)
    await settle(3000)
    await snap('impact-numerals')

    await goToRespawn('board-education')
    for(let i = 0; i < 2; i++)
    {
        await setPage('education', i)
        await settle(2500)
        expect(await textRatio('education'), `education page ${i} has text`).toBeGreaterThan(0.003)
        await snap(`education-page-${i + 1}`)
    }

    await goToRespawn('board-research')
    const researchTitles = await page.evaluate(() => window.game.world.signBoards.byId.get('research').pages.map((item) => item.title))
    expect(researchTitles).toEqual([ 'Narrator' ])
    for(let i = 0; i < researchTitles.length; i++)
    {
        await setPage('research', i)
        await settle(2500)
        expect(await textRatio('research'), `research page ${i} has text`).toBeGreaterThan(0.004)
        await snap(`research-page-${i + 1}`)
    }
})

test('hire me board (social), all pages', async() =>
{
    await goToRespawn('board-hire')
    for(let i = 0; i < 3; i++)
    {
        await setPage('hire', i)
        await settle(2500)
        expect(await textRatio('hire'), `hire page ${i} has text`).toBeGreaterThan(0.002)
        await snap(`hire-me-page-${i + 1}`)
    }
})

test('bowling scoreboard slides, all slides and a sliding transition', async() =>
{
    await goTo(11.5, 65.2, 12_000)
    // Look at the screen itself
    await page.evaluate(() => { const p = window.game.world.areas.bowling.screen.group.position; window.game.view.focusPoint.isTracking = false; window.game.view.focusPoint.position.set(p.x - 1.9, 0, p.z + 2.2) })
    await renderFrames()
    const count = await page.evaluate(() => window.game.world.areas.bowling.screen.slides.slides.length)
    expect(count).toBe(7)
    for(let i = 0; i < count; i++)
    {
        await page.evaluate((i) => window.game.world.areas.bowling.screen.slides.show(i), i)
        await page.waitForFunction((i) => { const slides = window.game.world.areas.bowling.screen.slides; return slides.index === i && !slides.needsDraw }, i)
        await renderFrames()
        await snap(`scoreboard-slide-${i + 1}`)
    }

    // Idle lane: the resume slides are on, not the pin display
    expect(await page.evaluate(() => window.game.world.areas.bowling.screen.slides.targetVisibility)).toBe(1)

    // Even after a strike the screen keeps the resume details: no X's, no discs, no STRIKE label
    await page.evaluate(() => { const b = window.game.world.areas.bowling; b.won = true; b.wonTime = window.game.ticker.elapsedScaled; for(const pin of b.pins.items) pin.isDown = true })
    await page.waitForFunction(() => { const slides = window.game.world.areas.bowling.screen.slides; return slides.visibility === slides.targetVisibility })
    await renderFrames()
    const display = await page.evaluate(() => { const s = window.game.world.areas.bowling.screen; return { slides: s.slides.targetVisibility, discs: s.discsMesh.visible, crosses: s.crossesMesh.visible, strike: s.labelStrike.visible } })
    expect(display).toEqual({ slides: 1, discs: false, crosses: false, strike: false })

    // Frozen halfway through a slide transition
    await page.evaluate(() => window.game.world.areas.bowling.screen.slides.show(2, 0.5))
    await page.waitForFunction(() => { const slides = window.game.world.areas.bowling.screen.slides; return slides.index === 2 && slides.transition === 0.5 && !slides.needsDraw })
    await renderFrames()
    await snap('scoreboard-transition')
})

test('map has a pin for every resume element', async() =>
{
    await page.evaluate(() => window.game.modals.open('map'))
    await settle(4000)
    const pins = await page.evaluate(() => [ ...document.querySelectorAll('.js-map-container .location .name') ].map(e => e.textContent.trim()))
    for(const name of [ 'About', 'Education', 'Research', 'Skills', 'More work', 'Apps & Tools', 'Side projects', 'Hire me', 'Impact' ])
        expect(pins, `map pin ${name}`).toContain(name)
    expect(await page.locator('.js-map-container .location.is-resume').count()).toBe(9)
    await snap('map')
    await page.evaluate(() => window.game.modals.close())
    await settle(1500)
})

test('finale card and no page errors', async() =>
{
    const states = await page.evaluate(() =>
    {
        const chapters = window.game.chapters
        const saved = chapters.items.map(item => item.done)
        const menuState = window.game.menu.state
        const readCard = () => ({
            kicker: chapters.finale.querySelector('.js-finale-kicker').textContent,
            title: chapters.finale.querySelector('.js-finale-title').textContent,
            copy: chapters.finale.querySelector('.js-finale-text').textContent
        })

        try
        {
            chapters.items.forEach((item, index) => { item.done = index === 0 })
            chapters.refresh()
            chapters.showFinale('summary')
            const summary = readCard()
            chapters.hideFinale()

            chapters.items.forEach(item => { item.done = true })
            chapters.refresh()
            chapters.showFinale('finale')
            return { summary, finale: readCard(), menuState }
        }
        finally
        {
            chapters.items.forEach((item, index) => { item.done = saved[index] })
            chapters.refresh()
        }
    })
    await settle(2000)
    expect(states.summary.kicker).toMatch(/1 of 7 chapters/i)
    expect(states.summary.title).toMatch(/quick overview/i)
    expect(states.finale.kicker).toMatch(/all 7 chapters done/i)
    expect(states.finale.title).toMatch(/full resume/i)
    await expect(page.locator('.chapters-finale')).toContainText(/full resume/i)
    await snap('finale-card')
    await page.keyboard.press('Escape')
    await expect(page.locator('.chapters-finale')).not.toHaveClass(/is-visible/)
    expect(await page.evaluate(() => window.game.menu.state)).toBe(states.menuState)

    expect(errors, errors.join('\n')).toEqual([])
})
