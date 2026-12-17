import * as THREE from 'three/webgpu'
import { color, Fn, uv, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { Game } from './Game.js'
import chaptersData from '../data/chapters.js'
import socialData from '../data/social.js'

const STORAGE_KEY = 'ranjeetResumeChapters'
const ARRIVE_RADIUS = 6 // Fallback for areas without a bounding zone: distance (m) to the respawn point that counts as "arrived"

/**
 * The guided path through the resume.
 * - 7 chapters (data/chapters.js), visited in order but never locked
 * - HUD pill + chapter list (top left), "Go" buttons teleport to a chapter
 * - a beacon marks the next stop in the world
 * - progress is saved in localStorage, a finale card shows when every chapter is done
 */
export class Chapters
{
    constructor()
    {
        this.game = Game.getInstance()

        this.items = chaptersData.map((data) => ({ ...data, done: false }))
        this.finaleShown = false
        this.finaleDelay = null
        this.finaleAutoPending = false
        this.listOpen = false
        this.load()

        this.setHud()
        this.setBeacon()
        this.setFinale()
        this.refresh()

        // Arrival detection (cheap: 7 distance checks, 4 times per second)
        this.checkTimer = 0
        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 15)
    }

    // ---------- State ----------

    load()
    {
        try
        {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
            for(const item of this.items)
                item.done = !!(saved.done && saved.done.includes(item.id))
            this.finaleShown = !!saved.finaleShown
        }
        catch(error)
        {
            // Storage not available, progress lives in memory only
        }
    }

    save()
    {
        try
        {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                done: this.items.filter(item => item.done).map(item => item.id),
                finaleShown: this.finaleShown
            }))
        }
        catch(error) {}
    }

    get doneCount()
    {
        return this.items.filter(item => item.done).length
    }

    get current()
    {
        return this.items.find(item => !item.done) ?? null
    }

    complete(item)
    {
        if(item.done)
            return

        item.done = true
        this.save()
        this.refresh()
        this.game.achievements.setProgress('chapters', this.doneCount)

        const number = this.items.indexOf(item) + 1
        const html = /* html */`
            <div class="top"><div class="title">Chapter ${number}: ${item.title}</div><div class="progress">${this.doneCount} / ${this.items.length}</div></div>
            <div class="bottom"><div class="description">${item.caption}</div></div>
        `
        // Hello is already visible in the spawn scene and tracker; its large toast obscures the opening drive.
        if(item.id !== 'hello')
            this.game.notifications.show(html, 'chapter', 5, null, `chapter-${item.id}`)

        if(this.doneCount === this.items.length && !this.finaleShown)
        {
            this.finaleShown = true
            this.save()
            // During the auto tour the summary waits for the end of the tour (see Autopilot.stop)
            if(this.game.autopilot && this.game.autopilot.active)
                this.finalePending = true
            else if(this.isReadingPresentation())
                this.finaleAutoPending = true
            else
            {
                this.finaleDelay = gsap.delayedCall(2.5, () =>
                {
                    this.finaleDelay = null
                    if(this.doneCount !== this.items.length || !this.finaleShown)
                        return
                    if(this.isReadingPresentation())
                        this.finaleAutoPending = true
                    else
                        this.showFinale()
                })
            }
        }
    }

    reset()
    {
        this.finaleDelay?.kill()
        this.finaleDelay = null
        this.finaleAutoPending = false
        this.finalePending = false

        for(const item of this.items)
            item.done = false

        this.finaleShown = false
        this.save()
        this.refresh()
        this.hideFinale()
        this.toggleList(false)
        this.go(this.items[0])
    }

    go(item)
    {
        // Proof is tracked by the existing Achievements area, but its useful
        // arrival point is the measured Impact Plaza parking spot.
        const respawnName = item.id === 'proof' && this.game.respawns.getByName('impactPlaza')
            ? 'impactPlaza'
            : item.area

        this.game.player.respawn(respawnName, () =>
        {
            this.game.view.focusPoint.isTracking = true
        })
    }

    // ---------- HUD ----------

    setHud()
    {
        this.element = document.createElement('div')
        this.element.classList.add('chapters')
        this.element.innerHTML = /* html */`
            <button class="pill" type="button" aria-expanded="false" title="Open the chapter list">
                <span class="step"></span>
                <span class="name"></span>
                <span class="dots"></span>
            </button>
            <div class="list" role="list">
                <div class="list-title">The resume in 7 chapters</div>
                <ol class="rows"></ol>
                <div class="list-actions">
                    <button type="button" class="action finale-open">Summary</button>
                    <button type="button" class="action restart">Restart</button>
                </div>
            </div>
        `
        this.game.domElement.append(this.element)

        this.pill = this.element.querySelector('.pill')
        this.stepElement = this.element.querySelector('.step')
        this.nameElement = this.element.querySelector('.name')
        this.dotsElement = this.element.querySelector('.dots')
        this.rowsElement = this.element.querySelector('.rows')
        this.listElement = this.element.querySelector('.list')

        // Rows
        this.rows = []
        this.items.forEach((item, index) =>
        {
            const row = document.createElement('li')
            row.classList.add('row')
            row.innerHTML = /* html */`
                <span class="mark">${index + 1}</span>
                <span class="text"><span class="row-title">${item.title}</span><span class="row-caption">${item.caption}</span></span>
                <button type="button" class="go" aria-label="Go to ${item.title}">Go</button>
            `
            row.querySelector('.go').addEventListener('click', (event) =>
            {
                event.currentTarget.blur()
                this.toggleList(false)
                this.go(item)
            })
            this.rowsElement.append(row)
            this.rows.push(row)

            const dot = document.createElement('span')
            dot.classList.add('dot')
            this.dotsElement.append(dot)
        })

        this.pill.addEventListener('click', (event) =>
        {
            event.currentTarget.blur()
            this.toggleList()
        })

        this.element.querySelector('.finale-open').addEventListener('click', (event) =>
        {
            event.currentTarget.blur()
            this.toggleList(false)
            this.showFinale('summary')
        })

        this.element.querySelector('.restart').addEventListener('click', (event) =>
        {
            event.currentTarget.blur()
            this.reset()
        })

        // Close when clicking elsewhere
        document.addEventListener('pointerdown', (event) =>
        {
            if(this.listOpen && !this.element.contains(event.target))
                this.toggleList(false)
        })
    }

    toggleList(force = null)
    {
        this.listOpen = force === null ? !this.listOpen : force
        this.element.classList.toggle('is-open', this.listOpen)
        this.pill.setAttribute('aria-expanded', this.listOpen ? 'true' : 'false')
    }

    refresh()
    {
        const current = this.current
        const total = this.items.length

        this.element.classList.toggle('is-complete', !current)

        if(current)
        {
            this.stepElement.textContent = `Next · ${this.items.indexOf(current) + 1} of ${total}`
            this.nameElement.textContent = current.title
        }
        else
        {
            this.stepElement.textContent = 'Complete'
            this.nameElement.textContent = `${total} of ${total} chapters`
        }

        this.items.forEach((item, index) =>
        {
            const isCurrent = item === current
            this.rows[index].classList.toggle('is-done', item.done)
            this.rows[index].classList.toggle('is-current', isCurrent)
            this.rows[index].querySelector('.mark').textContent = item.done ? '✓' : `${index + 1}`
            this.dotsElement.children[index].classList.toggle('is-done', item.done)
            this.dotsElement.children[index].classList.toggle('is-current', isCurrent)
        })

        this.updateBeaconTarget()
    }

    // Where a chapter is: its own target if it has one, otherwise the area's respawn point
    getPoint(item)
    {
        if(item.target)
            return item.target

        const respawn = this.game.respawns.getByName(item.area)
        return respawn ? { x: respawn.position.x, z: respawn.position.z } : null

    }

    // ---------- Beacon (marks the next stop) ----------

    setBeacon()
    {
        const accent = color('#8a3ff0')

        const beamMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
        beamMaterial.outputNode = Fn(() => vec4(accent.mul(1.4), uv().y.oneMinus().mul(0.45)))()

        const solidMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
        solidMaterial.outputNode = Fn(() => vec4(accent.mul(1.6), 0.85))()

        this.beacon = {}
        this.beacon.group = new THREE.Group()
        this.beacon.group.visible = false

        this.beacon.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 15, 12, 1, true), beamMaterial)
        this.beacon.beam.position.y = 7.5
        this.beacon.group.add(this.beacon.beam)

        this.beacon.ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.2, 40).rotateX(-Math.PI * 0.5), solidMaterial)
        this.beacon.ring.position.y = 0.12
        this.beacon.group.add(this.beacon.ring)

        this.beacon.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.7, 4).rotateX(Math.PI), solidMaterial)
        this.beacon.arrow.position.y = 16
        this.beacon.group.add(this.beacon.arrow)

        for(const mesh of [ this.beacon.beam, this.beacon.ring, this.beacon.arrow ])
        {
            mesh.castShadow = false
            mesh.receiveShadow = false
            mesh.frustumCulled = false
        }

        this.game.scene.add(this.beacon.group)
        this.beacon.targetId = null
    }

    updateBeaconTarget()
    {
        const current = this.current

        if(!current)
        {
            this.beacon.group.visible = false
            this.beacon.targetId = null
            return
        }

        if(this.beacon.targetId === current.id)
            return

        const point = this.getPoint(current)
        if(!point)
        {
            this.beacon.group.visible = false
            return
        }

        this.beacon.targetId = current.id
        this.beacon.group.position.set(point.x, 0, point.z)
        this.beacon.group.visible = true

        gsap.fromTo(this.beacon.group.scale, { x: 0.01, y: 0.01, z: 0.01 }, { x: 1, y: 1, z: 1, duration: 1, ease: 'back.out(2)', overwrite: true })
    }

    // ---------- Finale ----------

    setFinale()
    {
        const priority = { 'Resume PDF': 0, 'Resume page': 1, 'Mail': 2, 'LinkedIn': 3, 'GitHub': 4 }
        const links = socialData.filter(link => link.url).sort((a, b) => (priority[a.name] ?? 5) - (priority[b.name] ?? 5)).map(link =>
        {
            const external = link.url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''
            const download = link.icon === 'pdf' ? ' download' : ''
            const primary = link.icon === 'pdf' ? ' is-primary' : ''
            return `<a class="finale-link${primary}" href="${link.url}"${external}${download}>${link.name}</a>`
        }).join('')

        this.finale = document.createElement('div')
        this.finale.classList.add('chapters-finale')
        this.finale.setAttribute('role', 'dialog')
        this.finale.setAttribute('aria-modal', 'true')
        this.finale.setAttribute('aria-label', 'Résumé summary')
        this.finale.setAttribute('tabindex', '-1')
        this.finale.innerHTML = /* html */`
            <div class="finale-card">
                <div class="finale-kicker js-finale-kicker">All ${this.items.length} chapters done</div>
                <div class="finale-title js-finale-title">That's the full resume.</div>
                <p class="finale-text js-finale-text"></p>
                <div class="finale-links">${links}</div>
                <button type="button" class="finale-close">Keep exploring</button>
            </div>
        `
        this.game.domElement.append(this.finale)

        this.finale.querySelector('.finale-close').addEventListener('click', (event) =>
        {
            event.currentTarget.blur()
            this.hideFinale()
        })

        document.addEventListener('keydown', event =>
        {
            if(!this.finale.classList.contains('is-visible'))
                return

            event.stopPropagation()
            event.stopImmediatePropagation()

            if(event.code === 'Escape')
            {
                event.preventDefault()
                this.hideFinale()
                return
            }

            if(event.code === 'Tab')
            {
                const focusable = [ ...this.finale.querySelectorAll('a[href], button:not([disabled])') ]
                if(!focusable.length)
                {
                    event.preventDefault()
                    this.finale.focus()
                    return
                }

                const first = focusable[0]
                const last = focusable[focusable.length - 1]
                if(event.shiftKey && (document.activeElement === first || document.activeElement === this.finale || !this.finale.contains(document.activeElement)))
                {
                    event.preventDefault()
                    last.focus()
                }
                else if(!event.shiftKey && (document.activeElement === last || document.activeElement === this.finale || !this.finale.contains(document.activeElement)))
                {
                    event.preventDefault()
                    first.focus()
                }
            }
        })
    }

    // 'summary' can open before completion, 'finale' follows all chapters, 'hire' comes from the contact area.
    showFinale(mode = 'finale')
    {
        if(!this.finale.classList.contains('is-visible'))
            this.finaleOpener = document.activeElement

        const hire = mode === 'hire'
        const complete = mode === 'finale' && this.doneCount === this.items.length
        const kicker = this.finale.querySelector('.js-finale-kicker')
        const title = this.finale.querySelector('.js-finale-title')
        const copy = this.finale.querySelector('.js-finale-text')
        kicker.textContent = hire ? 'Let\'s talk' : complete ? `All ${this.items.length} chapters done` : `Résumé · ${this.doneCount} of ${this.items.length} chapters`
        title.textContent = hire ? 'Hire me.' : complete ? 'That\'s the full resume.' : 'A quick overview.'
        copy.textContent = hire
            ? 'Senior Full Stack Engineer with 5.5 years building React, Next.js and TypeScript products. Reach out by email or connect below.'
            : complete
                ? 'Senior Full Stack Engineer with 5.5 years building React, Next.js and TypeScript products, including HIPAA-compliant healthcare software.'
                : `Senior Full Stack Engineer with 5.5 years building React, Next.js and TypeScript products. You have completed ${this.doneCount} of ${this.items.length} chapters.`
        this.finale.classList.add('is-visible')
        this.finale.focus()
    }

    hideFinale()
    {
        if(!this.finale.classList.contains('is-visible'))
            return

        this.finale.classList.remove('is-visible')
        const opener = this.finaleOpener
        this.finaleOpener = null
        if(opener?.isConnected && !this.finale.contains(opener) && opener.getClientRects().length)
            opener.focus()
        else
            this.pill?.focus()
    }

    // ---------- Tick ----------

    update()
    {
        // No beacon during the intro (it would show through the reveal mask)
        if(this.game.reveal.step !== 2)
        {
            this.beacon.group.visible = false
            this.beacon.targetId = null
            return
        }

        if(this.finaleAutoPending && !this.isReadingPresentation())
        {
            this.finaleAutoPending = false
            if(this.finaleShown && this.doneCount === this.items.length)
                this.showFinale()
        }
        this.updateBeaconTarget()

        // Beacon animation
        if(this.beacon.group.visible)
        {
            const time = this.game.ticker.elapsedScaled
            this.beacon.arrow.position.y = 16 + Math.sin(time * 2.2) * 0.6
            this.beacon.arrow.rotation.y = time * 1.4
            const pulse = 1 + Math.sin(time * 3) * 0.12
            this.beacon.ring.scale.set(pulse, 1, pulse)
        }

        // Arrival detection
        this.checkTimer -= this.game.ticker.delta
        if(this.checkTimer > 0)
            return
        this.checkTimer = 0.25

        const position = this.game.player.position

        for(const item of this.items)
        {
            if(item.done)
                continue

            const point = this.getPoint(item)
            if(!point)
                continue

            const area = this.game.world.areas[item.area]
            const distance = Math.hypot(point.x - position.x, point.z - position.z)

            // Areas are only about 13 m apart: use their own bounding zone when they have one
            const hasZone = area && area.references.items.has('zoneBounding')
            let arrived = hasZone ? area.isIn : distance < (item.target?.radius ?? ARRIVE_RADIUS)

            // A chapter with its own target also counts when the car is within that target
            if(item.target && distance < item.target.radius)
                arrived = true

            if(arrived)
                this.complete(item)
        }
    }

    isReadingPresentation()
    {
        const html = document.documentElement
        return html.classList.contains('is-reading-board') || html.classList.contains('is-project-lab-cinematic')
    }
}
