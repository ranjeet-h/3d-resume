import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import boards from '../../sources/data/boards.js'
import lab from '../../sources/data/lab.js'
import projects from '../../sources/data/projects.js'

// The resume features built on top of the world: plain /resume/ page, chapter guide (gates, trail, start sign),
// skills forge, project decals, social props, resume passport tab, milestones, auto tour, lite mode, a11y basics.
// Screenshots go to test-results/features/ and are meant to be looked at.

const PHONE_RE = /(\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/
const OUT = 'test-results/features'
const FAST = process.env.E2E_FAST === '1'
let page
let shot = 0
const errors = []
const settle = (ms) => page.waitForTimeout(FAST ? Math.min(ms, 650) : ms)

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
    await settle(wait)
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
    await settle(8000)
    for(let i = 0; i < 40; i++)
    {
        if(await page.evaluate(() => window.game.reveal.step) >= 1)
            break
        await page.keyboard.press('ArrowUp')
        await settle(1500)
    }
    await page.waitForFunction(() => window.game.reveal.step === 2, null, { timeout: 240_000, polling: 1000 })
    await page.waitForFunction(() => !!(window.game.player && window.game.world?.areas?.cookie?.skillForge), null, { timeout: 90_000, polling: 500 })
    await settle(6000)
    await page.addStyleTag({ content: '.js-notifications { display: none !important }' })
    await page.evaluate(() => { window.game.chapters.reset(); window.game.achievements.reset() })
    await settle(3000)
    await page.waitForFunction(() => window.game.overlay.progress.value < 0.01 && window.game.player.state === 1, null, { timeout: 120_000, polling: 1000 })
    await settle(3000)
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

    const projectSections = await page.evaluate((html) =>
    {
        const doc = new DOMParser().parseFromString(html, 'text/html')
        const ids = [ 'projects', 'apps', 'more', 'lab', 'research' ]
        const sections = ids.map(id => doc.querySelector(`#${id}`)?.closest('section')).filter(Boolean)
        const titles = sections.flatMap(section => [ ...section.querySelectorAll('h3') ].map(heading => heading.textContent.trim()))
        const normalizedTitles = titles.map(title => title.toLowerCase().replace(/\s*\(private\)$/, ''))
        return {
            empty: sections.filter(section => !section.querySelector('article h3')).map(section => section.querySelector('h2')?.textContent),
            titles: normalizedTitles,
            links: [ ...doc.querySelectorAll('a[href]') ].map(anchor => anchor.getAttribute('href'))
        }
    }, html)
    expect(projectSections.empty, 'project sections should contain entries or be omitted').toEqual([])
    expect(new Set(projectSections.titles).size, 'project headings should be unique across sections').toBe(projectSections.titles.length)

    const expectedLinks = new Set([
        ...projects.flatMap(project => [ project.url, project.repository ]).filter(Boolean),
        ...lab.map(tool => tool.url).filter(Boolean),
        ...boards.flatMap(board => board.pages.flatMap(item => [
            ...(item.links ?? []).map(link => link.url),
            ...(item.meta && /^(github\.com|zenodo\.org)\//.test(item.meta) ? [ `https://${item.meta}` ] : [])
        ]))
    ])
    for(const url of expectedLinks)
        expect(projectSections.links, `retained project link ${url}`).toContain(url)
    expect(projectSections.links).toContain('https://zenodo.org/records/18671099')
    expect(projectSections.links).toContain('https://github.com/ranjeet-h/narrator')

    const careerBulletGroups = await page.evaluate((html) =>
    {
        const doc = new DOMParser().parseFromString(html, 'text/html')
        const section = doc.getElementById('experience')?.closest('section')
        return [ ...(section?.querySelectorAll('article') ?? []) ].map(article =>
        {
            const bullets = [ ...article.querySelectorAll('li') ].map(item => item.textContent.trim().toLowerCase())
            return { role: article.querySelector('h3')?.textContent, bullets }
        })
    }, html)
    expect(careerBulletGroups).toHaveLength(4)
    for(const { role, bullets } of careerBulletGroups)
        expect(new Set(bullets).size, `${role} should not repeat a résumé bullet`).toBe(bullets.length)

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
    await settle(3000)
    const after = await page.evaluate(() => ({ forged: window.game.world.areas.cookie.skillForge.forged, tokens: window.game.world.areas.cookie.skillForge.tokens.length, total: window.game.world.areas.cookie.skillForge.total, stored: localStorage.getItem('ranjeetSkillsForged') }))
    expect(after.forged).toBe(before + 1)
    expect(after.tokens).toBeGreaterThan(0)
    expect(after.total).toBe(37)
    expect(after.stored).toBe(String(after.forged))
    for(let i = 0; i < 4; i++)
        await page.evaluate(() => window.game.world.areas.cookie.skillForge.forge())
    await settle(5000)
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
    await settle(2500)
    await expect(page.locator('.resume-content .stamp')).toHaveCount(7)
    await expect(page.locator('.resume-content')).toContainText('Resume passport')
    await expect(page.locator('.resume-content .skill-list li')).toHaveCount(37)
    await expect(page.locator('.resume-content a[href$="Ranjeet-Harishchandre-Resume.pdf"]')).toBeVisible()
    await snap('resume-passport')

    const groups = await page.evaluate(() => [ 'chapters', 'jobs', 'projects', 'lab', 'boards', 'numbers', 'skills', 'contact', 'tour' ].map(name => !!window.game.achievements.groups.get(name)))
    expect(groups.every(Boolean)).toBe(true)

    await page.evaluate(() => window.game.menu.open('achievements'))
    await settle(2500)
    await snap('milestones')
    await page.evaluate(() => window.game.menu.close())
    await settle(1500)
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
    await settle(3000)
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

test('no prop stands inside a sign board', async() =>
{
    const blocked = await page.evaluate(() =>
    {
        const game = window.game
        const Vector3 = game.player.position.constructor
        const Matrix4 = game.scene.matrixWorld.constructor
        const boards = game.world.signBoards.items
        const found = []
        game.scene.updateMatrixWorld(true)

        game.scene.traverse((mesh) =>
        {
            if(!mesh.isMesh || !mesh.geometry?.attributes?.position) return
            for(let parent = mesh; parent; parent = parent.parent)
                if(parent.name === 'chassis001' || boards.some(board => board.group === parent)) return

            // Measured here: computeBoundingBox logs an error on the one world mesh that holds NaN positions
            const min = new Vector3(Infinity, Infinity, Infinity)
            const max = new Vector3(- Infinity, - Infinity, - Infinity)
            const point = new Vector3()
            for(let i = 0; i < mesh.geometry.attributes.position.count; i++)
            {
                point.fromBufferAttribute(mesh.geometry.attributes.position, i)
                if(!Number.isFinite(point.x + point.y + point.z)) continue
                min.min(point)
                max.max(point)
            }
            if(min.x > max.x) return

            for(let index = 0; index < (mesh.isInstancedMesh ? mesh.count : 1); index++)
            {
                const matrix = mesh.matrixWorld.clone()
                if(mesh.isInstancedMesh)
                {
                    const instance = new Matrix4()
                    mesh.getMatrixAt(index, instance)
                    matrix.multiply(instance)
                }

                const corners = []
                for(const x of [ min.x, max.x ]) for(const y of [ min.y, max.y ]) for(const z of [ min.z, max.z ])
                    corners.push(new Vector3(x, y, z).applyMatrix4(matrix))
                const range = (list, axis) => [ Math.min(...list.map(v => v[axis])), Math.max(...list.map(v => v[axis])) ]

                // Only prop-sized things: whole-area meshes have boxes that cover everything
                const [ x0, x1 ] = range(corners, 'x')
                const [ z0, z1 ] = range(corners, 'z')
                if(x1 - x0 > 4 || z1 - z0 > 4) continue

                for(const board of boards)
                {
                    const inverse = board.group.matrixWorld.clone().invert()
                    const local = corners.map(v => v.clone().applyMatrix4(inverse))
                    const [ lx0, lx1 ] = range(local, 'x')
                    const [ ly0, ly1 ] = range(local, 'y')
                    const [ lz0, lz1 ] = range(local, 'z')
                    const half = board.width / 2
                    if(!(lx1 > - half && lx0 < half && ly1 > 0.9 && ly0 < board.top - 0.3 && lz1 > - 0.3 && lz0 < 0.3))
                        continue

                    // The boxes touch: confirm with a real vertex inside the screen slab
                    const toBoard = inverse.clone().multiply(matrix)
                    const position = mesh.geometry.attributes.position
                    const vertex = new Vector3()
                    for(let i = 0; i < position.count; i++)
                    {
                        vertex.fromBufferAttribute(position, i).applyMatrix4(toBoard)
                        if(Math.abs(vertex.x) < half && vertex.y > 0.9 && vertex.y < board.top - 0.3 && Math.abs(vertex.z) < 0.3)
                        {
                            found.push(`${board.id}: ${mesh.parent?.name || mesh.name || 'mesh'}`)
                            break
                        }
                    }
                }
            }
        })
        return [ ...new Set(found) ]
    })

    expect(blocked).toEqual([])
})

test('no console errors from the new features', async() =>
{
    expect(errors, errors.join('\n')).toEqual([])
})
