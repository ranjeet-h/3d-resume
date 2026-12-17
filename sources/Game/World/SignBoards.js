import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import { SignBoard } from './SignBoard.js'
import boardsData from '../../data/boards.js'
import socialData from '../../data/social.js'
import { InteractivePoints } from '../InteractivePoints.js'
import { Inputs } from '../Inputs/Inputs.js'
import { Menu } from '../Menu.js'
import { Modals } from '../Modals.js'

/**
 * All the multi-page sign boards of the world (data/boards.js).
 */
export class SignBoards
{
    constructor()
    {
        this.game = Game.getInstance()

        this.items = boardsData.map(data => new SignBoard(data))
        this.byId = new Map(this.items.map(item => [ item.id, item ]))
        this.readingBoard = null
        this.setLinks()
        this.setInteractivePoints()
        this.setInputs()
        this.setClickAreas()

        // One respawn point per board, in front of it (used by the map pins and the chapter list)
        for(const item of this.items)
        {
            const data = boardsData.find(board => board.id === item.id)
            const spot = data.respawn ?? { x: item.group.position.x + 2.5, z: item.group.position.z + 2.5 }
            item.respawn = {
                name: `board-${item.id}`,
                position: new THREE.Vector3(spot.x, 4, spot.z),
                rotation: spot.rotation ?? - Math.PI * 0.75, // explicit measured exit heading, legacy default faces the board
                pinOnly: true
            }
            this.game.respawns.items.set(item.respawn.name, item.respawn)
        }

        this.revealed = false

        this.game.ticker.events.on('tick', () =>
        {
            // Plain materials ignore the intro reveal mask: keep the boards hidden until the intro is over
            const revealed = this.game.reveal.step === 2
            if(revealed !== this.revealed)
            {
                this.revealed = revealed
                for(const item of this.items)
                    item.group.visible = revealed
            }
            if(!revealed)
                return

            const player = this.game.player.position
            for(const item of this.items)
            {
                item.update(player)

            }
        }, 12)

        for(const item of this.items)
            item.group.visible = false
    }

    // Each board knows the link of its current page, for the ribbon and the key sign
    setLinks()
    {
        for(const item of this.items)
        {
            item.onPageChange = () => { item.currentLink = this.linkForPage(item, item.pages[item.page]) }
            item.onPageChange()
            item.drawKeySign()
        }
    }

    // Arrows, ribbon and key sign can be clicked while reading, like on the Lab board
    setClickAreas()
    {
        for(const item of this.items)
        {
            const lit = object => (on) => () => object.scale.setScalar(on ? 1.12 : 1)
            const areas = [
                ...item.arrows.filter(() => item.pages.length > 1).map(arrow => ({ shape: arrow.body, target: arrow.group, onClick: () => this.step(arrow.side) })),
                { shape: item.ribbon.body, target: null, onClick: () => this.openLink() },
                { shape: item.keySign.openRow, target: null, onClick: () => this.openLink() },
                { shape: item.keySign.exitRow, target: null, onClick: () => this.close() },
            ]
            item.clickAreas = areas.map(({ shape, target, onClick }) => this.game.rayCursor.addIntersect({
                active: false,
                shape,
                onClick,
                onEnter: target ? lit(target)(true) : undefined,
                onLeave: target ? lit(target)(false) : undefined
            }))
        }
    }

    setClickable(item, active)
    {
        for(const area of item.clickAreas)
            area.active = active
    }

    setInteractivePoints()
    {
        for(const item of this.items)
        {
            const yaw = item.group.rotation.y
            const front = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
            const position = new THREE.Vector3(item.group.position.x, 0, item.group.position.z).addScaledVector(front, 3.2)
            item.interactivePoint = this.game.interactivePoints.create(
                position,
                `Read ${item.title}`,
                InteractivePoints.ALIGN_RIGHT,
                InteractivePoints.STATE_CONCEALED,
                () => this.open(item),
                () => this.game.inputs.interactiveButtons.addItems([ 'interact' ]),
                () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
                () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ])
            )
        }
    }

    setInputs()
    {
        this.game.inputs.interactiveButtons.events.on('previous', () => this.step(-1))
        this.game.inputs.interactiveButtons.events.on('next', () => this.step(1))
        this.game.inputs.interactiveButtons.events.on('open', () => this.openLink())
        this.game.inputs.interactiveButtons.events.on('close', () => this.close())
        this.game.inputs.events.on('left', action => { if(action.active) this.step(-1) })
        this.game.inputs.events.on('right', action => { if(action.active) this.step(1) })
        this.game.inputs.events.on('forward', action => { if(action.active && !action.activeKeys.has('Gamepad.r2')) this.step(-1) })
        this.game.inputs.events.on('backward', action => { if(action.active && !action.activeKeys.has('Gamepad.l2')) this.step(1) })
        this.game.inputs.events.on('interact', action =>
        {
            if(!this.readingBoard) return
            if(action.active)
            {
                if(this.ignoreInteractUntilRelease)
                {
                    this.ignoreCloseUntilRelease = action.activeKeys.has('Gamepad.cross')
                    return
                }
                // The gamepad button also closes (see handleClose), so it never opens a tab
                if(action.activeKeys.has('Gamepad.cross'))
                    return
                // Same as Projects and Lab: Enter / E opens the link. Without a link it goes back
                const board = this.readingBoard
                if(this.linkForPage(board, board.pages[board.page]))
                    this.openLink()
                else
                    this.close()
            }
            else
                this.ignoreInteractUntilRelease = false
        })
        this.game.menu.events.on('open', () => this.close(true))
        this.game.modals.events.on('open', () => this.close(true))
        this.game.inputs.events.on('modeChange', () =>
        {
            if(this.readingBoard)
                this.showReadingOverlay(this.readingBoard, true)
        })
        this.game.ticker.events.on('tick', () =>
        {
            if(this.readingBoard && this.game.autopilot?.active)
                this.close()
        }, 13)
    }

    open(item)
    {
        if(this.readingBoard || !this.items.includes(item) || this.game.autopilot?.active) return
        if([ Menu.OPEN, Menu.OPENING ].includes(this.game.menu.state) || [ Modals.OPEN, Modals.OPENING ].includes(this.game.modals.state)) return
        this.previousFocus = document.activeElement
        this.readingBoard = item
        this.ignoreInteractUntilRelease = true
        this.ignoreCloseUntilRelease = false
        item.setReading(true)
        this.setClickable(item, true)
        this.playSounds()
        const yaw = item.group.rotation.y
        const front = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
        // Far enough to fit the whole board with its title, aimed a bit low so the button bar sits under it,
        // and high enough to look over the parked car
        const lens = this.game.view.camera
        const halfFov = Math.tan(THREE.MathUtils.degToRad(lens.fov * 0.5))
        const distance = Math.max(6 / (2 * halfFov), (item.width + 4.8) / (2 * halfFov * lens.aspect))
        const center = new THREE.Vector3(item.group.position.x, item.screenCenterY + 0.35, item.group.position.z)
        const camera = center.clone().addScaledVector(front, distance).add(new THREE.Vector3(0, distance * 0.3, 0))
        this.game.inputs.filters.delete('wandering')
        this.game.inputs.filters.add('cinematic')
        this.previousPortraitOffset = this.game.view.cinematic.nonIdealRatioOffset
        this.game.view.cinematic.nonIdealRatioOffset = Math.max(2.5, item.width * 0.65)
        this.game.view.cinematic.start(camera, center)
        this.game.interactivePoints.temporaryHide()
        this.game.physicalVehicle.deactivate()
        this.game.inputs.interactiveButtons.clearItems()
        const controls = [ 'previous', 'next' ]
        if(this.linkForPage(item, item.pages[item.page])) controls.push('open')
        controls.push('close')
        this.game.inputs.interactiveButtons.addItems(controls)
        this.showReadingOverlay(item)
        this.game.achievements.setProgress('boards', item.id)
    }

    step(direction)
    {
        if(!this.readingBoard || this.readingBoard.pages.length < 2) return
        this.readingBoard.setPage(this.readingBoard.page + direction, direction)
        this.playSounds()
        const controls = [ 'previous', 'next' ]
        if(this.linkForPage(this.readingBoard, this.readingBoard.pages[this.readingBoard.page])) controls.push('open')
        controls.push('close')
        this.game.inputs.interactiveButtons.clearItems()
        this.game.inputs.interactiveButtons.addItems(controls)
        this.showReadingOverlay(this.readingBoard)
    }

    // The same three sounds as a page change on the Lab board
    playSounds()
    {
        for(const name of [ 'click', 'slide', 'assemble' ])
            this.game.audio.groups.get(name)?.play()
    }

    linkForPage(board, page)
    {
        if(!page) return null
        if(board.id === 'hire')
        {
            const social = socialData.find(item => page.meta && item.url?.toLowerCase().includes(page.meta.toLowerCase()))
            if(social) return social.url
        }
        if(page.meta?.includes('github.com/'))
            return `https://${page.meta.replace(/^https?:\/\//, '')}`
        if(page.meta?.startsWith('zenodo.org/'))
            return `https://${page.meta}`
        return page.url ?? null
    }

    showReadingOverlay(board, preserveScroll = false)
    {
        if(!this.helpElement)
        {
            this.readerOverlay = document.createElement('div')
            this.readerOverlay.className = 'board-reader-overlay'
            this.readerOverlay.setAttribute('role', 'dialog')
            this.readerOverlay.setAttribute('aria-modal', 'true')
            this.readerOverlay.setAttribute('aria-label', 'Résumé board reader')
            this.readerOverlay.tabIndex = -1
            this.readerOverlay.addEventListener('keydown', event =>
            {
                if((event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLButtonElement)
                    event.stopPropagation()
                if(event.key !== 'Tab') return
                const buttons = [ ...this.readerOverlay.querySelectorAll('button:not([hidden])') ]
                if(!buttons.length) return
                const first = buttons[0]
                const last = buttons[buttons.length - 1]
                if(event.shiftKey && (document.activeElement === first || document.activeElement === this.readerOverlay))
                {
                    event.preventDefault()
                    last.focus()
                }
                else if(!event.shiftKey && document.activeElement === last)
                {
                    event.preventDefault()
                    first.focus()
                }
            })
            this.readerHeader = document.createElement('div')
            this.readerHeader.className = 'board-reader-header'
            this.sectionElement = document.createElement('strong')
            this.sectionElement.className = 'board-reader-section'
            this.pageElement = document.createElement('span')
            this.pageElement.className = 'board-reader-page'
            const actions = document.createElement('div')
            actions.className = 'board-reader-actions'
            this.previousButton = this.createReaderButton('Previous', () => this.step(-1))
            this.nextButton = this.createReaderButton('Next', () => this.step(1))
            this.openButton = this.createReaderButton('Open link · Enter', () => this.openLink())
            this.closeButton = this.createReaderButton('Close · Esc', () => this.close())
            actions.append(this.previousButton, this.nextButton, this.openButton, this.closeButton)
            this.readerHeader.append(this.sectionElement, this.pageElement, actions)
            this.helpElement = document.createElement('div')
            this.helpElement.className = 'board-reading-help'
            this.helpElement.setAttribute('role', 'status')
            this.readerContent = document.createElement('article')
            this.readerContent.className = 'board-reader-content'
            this.readerTitle = document.createElement('h1')
            this.readerSubtitle = document.createElement('h2')
            this.readerMeta = document.createElement('p')
            this.readerBullets = document.createElement('ul')
            this.readerChips = document.createElement('ul')
            this.readerChips.className = 'board-reader-chips'
            this.readerContent.append(this.readerTitle, this.readerSubtitle, this.readerMeta, this.readerBullets, this.readerChips)
            this.pageElement.setAttribute('aria-live', 'polite')
            this.readerOverlay.append(this.readerHeader, this.helpElement, this.readerContent)
            this.game.domElement.append(this.readerOverlay)
        }
        const scrollTop = preserveScroll ? this.readerContent.scrollTop : 0

        const hasLink = Boolean(this.linkForPage(board, board.pages[board.page]))
        const page = board.pages[board.page]
        const multiplePages = board.pages.length > 1
        this.previousButton.hidden = !multiplePages
        this.nextButton.hidden = !multiplePages
        this.sectionElement.textContent = board.title
        this.pageElement.textContent = `Page ${board.page + 1} of ${board.pages.length}`
        this.openButton.hidden = !hasLink
        const touchMode = this.game.inputs.mode === Inputs.MODE_TOUCH
        this.openButton.textContent = hasLink ? `Open link${touchMode ? '' : ' · Enter'}` : 'Open link'
        this.closeButton.textContent = touchMode ? 'Close' : 'Close · Esc'
        const hints = []
        if(multiplePages) hints.push('← / →: pages')
        if(hasLink) hints.push('Enter: open link')
        hints.push('Esc: close')
        this.helpElement.textContent = touchMode
            ? 'Use the buttons above to read and return to driving'
            : hints.join(' · ')
        this.readerTitle.textContent = page.title ?? ''
        this.readerSubtitle.textContent = page.subtitle ?? ''
        this.readerMeta.textContent = page.meta ?? ''
        this.readerMeta.hidden = !page.meta
        this.readerBullets.replaceChildren(...(page.bullets ?? []).map(text =>
        {
            const item = document.createElement('li')
            item.textContent = text
            return item
        }))
        this.readerBullets.hidden = !(page.bullets?.length)
        this.readerChips.replaceChildren(...(page.chips ?? []).map(text =>
        {
            const item = document.createElement('li')
            item.textContent = text
            return item
        }))
        this.readerChips.hidden = !(page.chips?.length)
        this.readerContent.style.setProperty('--board-accent', board.theme.accent)
        this.readerContent.scrollTop = scrollTop
        this.readerOverlay.hidden = false
        this.readerOverlay.style.display = 'flex'
        document.documentElement.classList.add('is-reading-board')
        document.documentElement.classList.toggle('is-touch-input', touchMode)
        // Focus the dialog, never a button: moving focus to a button while Enter is still
        // down makes the browser click it, which closed the board as soon as it opened
        if(!this.readerOverlay.contains(document.activeElement))
            this.readerOverlay.focus()
    }

    createReaderButton(label, callback)
    {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = label
        button.className = 'board-reader-button'
        button.addEventListener('click', callback)
        return button
    }

    openLink()
    {
        if(!this.readingBoard) return
        const url = this.linkForPage(this.readingBoard, this.readingBoard.pages[this.readingBoard.page])
        if(url) window.open(url, '_blank', 'noopener,noreferrer')
    }

    close(preserveInputFilters = false)
    {
        if(!this.readingBoard) return
        const item = this.readingBoard
        this.readingBoard = null
        item.setReading(false)
        this.setClickable(item, false)
        this.game.inputs.filters.delete('cinematic')
        if(!preserveInputFilters)
            this.game.inputs.filters.add('wandering')
        this.game.view.cinematic.end()
        if(this.previousPortraitOffset !== undefined)
        {
            this.game.view.cinematic.nonIdealRatioOffset = this.previousPortraitOffset
            this.previousPortraitOffset = undefined
        }
        this.game.physicalVehicle.activate()
        this.game.inputs.interactiveButtons.clearItems()
        this.game.interactivePoints.recover()
        if(this.readerOverlay)
        {
            this.readerOverlay.hidden = true
            this.readerOverlay.style.display = 'none'
        }
        document.documentElement.classList.remove('is-reading-board')
        document.documentElement.classList.remove('is-touch-input')
        if(!preserveInputFilters && this.previousFocus instanceof HTMLElement && this.previousFocus.isConnected)
            this.previousFocus.focus()
    }

    handleClose(action)
    {
        if(!this.readingBoard) return false
        if(action.active)
        {
            if(this.ignoreCloseUntilRelease)
                return true
            this.close()
        }
        else
            this.ignoreCloseUntilRelease = false
        return true
    }
}
