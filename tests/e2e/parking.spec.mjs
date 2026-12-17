import { test, expect } from '@playwright/test'

// Opt-in fixed-step clearance check for measured map/chapter parking positions.
test.skip(!process.env.E2E_PARKING, 'Set E2E_PARKING=1 to run the fixed-step parking check')

let page

test.beforeAll(async({ browser }) =>
{
    page = await browser.newPage()
    await page.goto('/?lite')
    await page.waitForFunction(() => !!window.game?.reveal, null, { timeout: 60_000, polling: 500 })

    for(let i = 0; i < 40; i++)
    {
        if(await page.evaluate(() => window.game.reveal.step) >= 1)
            break
        await page.keyboard.press('ArrowUp')
        await page.waitForTimeout(250)
    }

    await page.waitForFunction(() => window.game.reveal.step === 2 && window.game.player?.state === 1 && window.game.world?.signBoards, null, { timeout: 240_000, polling: 500 })
    await expect.poll(() => page.evaluate(() => window.game.quality.isLite)).toBe(true)

    await page.evaluate(() =>
    {
        window.game.rendering.renderer.setAnimationLoop(null)
        window.game.rendering.render = () => {}
    })
})

test.afterAll(async() => { await page?.close() })

test('measured parking respawns have a clear forward escape', async() =>
{
    for(const name of [ 'board-skills', 'board-moreWork', 'board-apps', 'board-sideProjects', 'projects', 'bridge' ])
    {
        const start = await page.evaluate((name) =>
        {
            const game = window.game
            const respawn = game.respawns.getByName(name)
            game.physicalVehicle.moveTo(respawn.position, respawn.rotation)

            const tick = (steps) =>
            {
                for(let i = 0; i < steps; i++)
                    game.ticker.update(game.ticker.elapsed * 1000 + 1000 / 60)
            }
            tick(75)
            return { x: game.physicalVehicle.position.x, z: game.physicalVehicle.position.z }
        }, name)

        await page.keyboard.down('ArrowUp')
        await page.evaluate(() =>
        {
            const game = window.game
            for(let i = 0; i < 50; i++)
                game.ticker.update(game.ticker.elapsed * 1000 + 1000 / 60)
        })
        await page.keyboard.up('ArrowUp')

        const end = await page.evaluate(() =>
        {
            const p = window.game.physicalVehicle.position
            return { x: p.x, y: p.y, z: p.z }
        })
        expect(Math.hypot(end.x - start.x, end.z - start.z), `${name} should drive out of its parking spot`).toBeGreaterThan(5)
        expect(end.y, `${name} should remain above the ground`).toBeGreaterThan(0.7)
    }
})
