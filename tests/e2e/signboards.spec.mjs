import { test, expect } from '@playwright/test'

test('sign board can be read at a controlled pace and exited with Escape', async({ page }) =>
{
    test.setTimeout(240_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.waitForFunction(() => Boolean(window.game), null, { timeout: 60_000 })
    await page.waitForTimeout(5000)
    for(let i = 0; i < 40; i++)
    {
        if(await page.evaluate(() => window.game.reveal.step) >= 1) break
        await page.keyboard.press('ArrowUp')
        await page.waitForTimeout(1000)
    }
    await page.waitForFunction(() => window.game.reveal.step === 2, null, { timeout: 180_000 })
    await page.waitForFunction(() => Boolean(window.game.world.signBoards), null, { timeout: 30_000 })

    const boardSpot = await page.evaluate(() =>
    {
        const board = window.game.world.signBoards.byId.get('about')
        const yaw = board.group.rotation.y
        return [ board.group.position.x + Math.sin(yaw) * 3.2, board.group.position.z + Math.cos(yaw) * 3.2 ]
    })
    await page.evaluate(([ x, z ]) => window.game.physicalVehicle.moveTo(new window.game.player.position.constructor(x, 2, z), 0), boardSpot)
    await page.waitForFunction(() => window.game.world.signBoards.byId.get('about').interactivePoint.isIn, null, { timeout: 10_000 })
    await page.keyboard.press('e')
    await expect.poll(() => page.evaluate(() => Boolean(window.game.world.signBoards.readingBoard))).toBe(true)

    const state = await page.evaluate(async() =>
    {
        const game = window.game
        const boards = game.world.signBoards
        const board = boards.readingBoard
        board.pageDuration = 0.01
        const initialPage = board.page
        await new Promise(resolve => setTimeout(resolve, 500))
        const stayedOnPage = board.page === initialPage
        boards.step(1)
        const advanced = board.page !== initialPage
        const previousMode = game.inputs.mode
        game.inputs.mode = game.inputs.constructor.MODE_TOUCH
        boards.showReadingOverlay(board)
        const touchHelp = boards.helpElement.textContent.includes('buttons above')
        const hasDesktopControls = boards.nextButton.isConnected && boards.closeButton.isConnected
        const semanticText = boards.readerTitle.textContent === board.pages[board.page].title && boards.readerBullets.children.length > 0
        const mobileFont = getComputedStyle(boards.readerContent).fontSize
        boards.ignoreCloseUntilRelease = true
        const closeIgnoredForOpeningCross = boards.handleClose({ active: true, activeKeys: new Set([ 'Gamepad.cross' ]) })
        const stillReading = Boolean(boards.readingBoard)
        boards.handleClose({ active: false, activeKeys: new Set() })
        game.inputs.mode = previousMode
        const hire = boards.byId.get('hire')
        const hireLink = boards.linkForPage(hire, hire.pages[0])
        return { stayedOnPage, advanced, touchHelp, hasDesktopControls, semanticText, mobileFont, closeIgnoredForOpeningCross, stillReading, hireLink }
    })
    expect(state.stayedOnPage).toBe(true)
    expect(state.advanced).toBe(true)
    expect(state.touchHelp).toBe(true)
    expect(state.hasDesktopControls).toBe(true)
    expect(state.semanticText).toBe(true)
    expect(state.mobileFont).toBe('16px')
    expect(state.closeIgnoredForOpeningCross).toBe(true)
    expect(state.stillReading).toBe(true)
    expect(state.hireLink).toMatch(/^mailto:/)

    const next = page.getByRole('button', { name: 'Next' })
    const beforeClick = await page.locator('.board-reader-page').textContent()
    await next.click()
    await expect(page.locator('.board-reader-page')).not.toHaveText(beforeClick)
    await next.focus()
    const beforeEnter = await page.locator('.board-reader-page').textContent()
    await page.keyboard.press('Enter')
    await expect(page.locator('.board-reader-page')).not.toHaveText(beforeEnter)
    await expect.poll(() => page.evaluate(() => Boolean(window.game.world.signBoards.readingBoard))).toBe(true)
    const beforeArrow = await page.locator('.board-reader-page').textContent()
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('.board-reader-page')).not.toHaveText(beforeArrow)
    const beforeSpace = await page.locator('.board-reader-page').textContent()
    await page.keyboard.press('Space')
    await expect(page.locator('.board-reader-page')).not.toHaveText(beforeSpace)
    const close = page.getByRole('button', { name: /Close/ })
    await close.focus()
    await page.keyboard.press('Tab')
    const previous = page.getByRole('button', { name: 'Previous' })
    await expect(previous).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(close).toBeFocused()
    await page.keyboard.press('Escape')
    await expect.poll(() => page.evaluate(() => window.game.world.signBoards.readingBoard === null)).toBe(true)
    expect(await page.evaluate(() => window.game.achievements.groups.get('boards').progress.has('about'))).toBe(true)

    // Enter opens the board and it stays open (on desktop the card is read on the board itself)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.waitForFunction(() => window.game.world.signBoards.byId.get('about').interactivePoint.isIn, null, { timeout: 20_000 })
    await page.waitForTimeout(2000)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1500)
    expect(await page.evaluate(() => Boolean(window.game.world.signBoards.readingBoard))).toBe(true)
    await expect(page.locator('.board-reader-content')).toHaveCSS('width', '1px')

    // The arrow on the board turns the page with the mouse
    const arrow = await page.evaluate(() =>
    {
        const game = window.game
        const body = game.world.signBoards.byId.get('about').arrows.find(item => item.side === 1).body
        const point = body.getWorldPosition(new game.player.position.constructor()).project(game.view.camera)
        const rect = game.canvasElement.getBoundingClientRect()
        return { x: rect.x + (point.x + 1) / 2 * rect.width, y: rect.y + (1 - point.y) / 2 * rect.height }
    })
    const beforeArrowClick = await page.evaluate(() => window.game.world.signBoards.byId.get('about').page)
    await page.mouse.move(arrow.x, arrow.y)
    await page.waitForTimeout(800)
    await page.mouse.down()
    await page.waitForTimeout(400)
    await page.mouse.up()
    await expect.poll(() => page.evaluate(() => window.game.world.signBoards.byId.get('about').page)).not.toBe(beforeArrowClick)
    await page.keyboard.press('Escape')
    await expect.poll(() => page.evaluate(() => window.game.world.signBoards.readingBoard === null)).toBe(true)
})
