import { Game } from './Game.js'
import routeData from '../data/route.js'
import tourData from '../data/tour.js'
import chaptersData from '../data/chapters.js'

const REACH = 2.6 // Distance at which a waypoint counts as reached
const CRUISE = 0.78 // Throttle on straight lines
const STUCK_TIME = 2.2 // Seconds without moving before reversing
const DRIVING_KEYS = [ 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyB', 'Space' ]

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))

/**
 * Auto tour. Feeds throttle and steering into Player.updatePrePhysics (see `controls`) and follows data/route.js,
 * parking for a few seconds at each chapter while a caption explains it.
 * Any driving key, click or touch hands the wheel back. P starts and stops it, Space pauses.
 */
export class Autopilot
{
    constructor()
    {
        this.game = Game.getInstance()

        this.active = false
        this.paused = false
        this.stop = this.stop.bind(this)

        // Flatten the legs into stops: stop i is reached by following legs[i - 1]
        this.legs = routeData
        this.stops = tourData.map(item =>
        {
            const chapter = chaptersData.find(chapter => chapter.id === item.chapter)
            return { ...item, title: chapter.title }
        })

        this.state = null // { stop, point, dwell, stuck... }
        this.controls = { accelerating: 0, steering: 0, braking: 0 }

        this.setUi()
        this.setInputs()

        this.game.ticker.events.on('tick', () => this.update(), 4)
    }

    // ---------- UI ----------

    setUi()
    {
        // Caption bar
        this.element = document.createElement('div')
        this.element.className = 'tour'
        this.element.setAttribute('role', 'status')
        this.element.setAttribute('aria-live', 'polite')
        this.element.innerHTML = /* html */`
            <div class="tour-top">
                <span class="tour-label">Auto tour</span>
                <span class="tour-dots"></span>
                <span class="tour-buttons">
                    <button type="button" class="js-tour-pause" aria-label="Pause the tour">Pause</button>
                    <button type="button" class="js-tour-next" aria-label="Skip to the next stop">Skip ahead</button>
                    <button type="button" class="js-tour-stop" aria-label="Stop the tour and drive yourself">Drive myself</button>
                </span>
            </div>
            <div class="tour-caption"></div>
        `
        this.game.domElement.append(this.element)

        this.captionElement = this.element.querySelector('.tour-caption')
        this.dotsElement = this.element.querySelector('.tour-dots')
        this.pauseButton = this.element.querySelector('.js-tour-pause')
        this.dotsElement.innerHTML = this.stops.map(() => '<i></i>').join('')

        this.pauseButton.addEventListener('click', () => this.togglePause())
        this.element.querySelector('.js-tour-next').addEventListener('click', () => this.skipAhead())
        this.element.querySelector('.js-tour-stop').addEventListener('click', () => this.stop('button'))

        // Trigger button, under the map button
        this.trigger = document.createElement('button')
        this.trigger.type = 'button'
        this.trigger.className = 'tour-trigger'
        this.trigger.setAttribute('aria-label', 'Watch the auto tour (P)')
        this.trigger.innerHTML = '<span class="icon">▶</span><span class="label">Tour</span>'
        this.trigger.addEventListener('click', () => this.active ? this.stop('button') : this.start())
        this.game.domElement.append(this.trigger)

        // Intro button, next to "Skip the game"
        this.intro = document.createElement('button')
        this.intro.type = 'button'
        this.intro.className = 'tour-intro'
        this.intro.textContent = 'Watch the 2-minute auto tour'
        this.intro.addEventListener('click', () => this.start())
        document.body.append(this.intro)

        // Options tab row
        const respawnRow = document.querySelector('.js-respawn')?.closest('tr')
        if(respawnRow)
        {
            const row = document.createElement('tr')
            row.innerHTML = /* html */`
                <td>Auto tour</td>
                <td><button type="button" class="js-options-tour button is-small has-tooltip"><div class="tooltip">The car drives the whole resume for you</div>Watch</button></td>
            `
            respawnRow.parentElement.insertBefore(row, respawnRow)
            row.querySelector('button').addEventListener('click', () =>
            {
                this.game.menu.close()
                this.start()
            })
        }
    }

    setInputs()
    {
        addEventListener('keydown', (event) =>
        {
            if(event.target && /INPUT|TEXTAREA/.test(event.target.tagName))
                return
            if(event.repeat)
                return

            if(event.code === 'KeyP' && !event.ctrlKey && !event.metaKey)
            {
                this.active ? this.stop('key') : this.start()
                return
            }

            if(!this.active)
                return

            if(event.code === 'Escape')
                this.stop('key')
            else if(event.code === 'Space')
            {
                event.preventDefault()
                this.togglePause()
            }
            else if(DRIVING_KEYS.includes(event.code))
                this.stop('key')
        })

        // Taking the wheel with the pointer (but not by pressing the tour buttons)
        this.game.domElement.addEventListener('pointerdown', (event) =>
        {
            if(!this.active)
                return
            if(event.target.closest('.tour, .tour-trigger, .chapters, .js-menu-trigger, .js-map-trigger'))
                return
            if(event.target.tagName === 'CANVAS')
                this.stop('pointer')
        })

        document.addEventListener('visibilitychange', () =>
        {
            if(document.hidden && this.active)
                this.stop('hidden')
        })
    }

    // ---------- Flow ----------

    start()
    {
        if(this.active)
            return

        const begin = () =>
        {
            this.active = true
            this.paused = false
            this.state = { stop: 0, point: 0, dwell: 0, wait: 0.8, stuck: 0, reverse: 0, resets: 0, last: null, lastTime: 0 }
            this.stats = { stops: 0 }
            document.documentElement.classList.add('is-touring')
            this.pauseButton.textContent = 'Pause'
            this.enterStop(0, true)
        }

        // From the intro: start the game first
        if(this.game.reveal.step < 2)
        {
            if(this.game.reveal.step === 0)
                dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' }))

            const wait = () =>
            {
                if(this.game.reveal.step === 2)
                    begin()
                else
                    requestAnimationFrame(wait)
            }
            wait()
            return
        }

        begin()
    }

    stop(reason = 'button')
    {
        if(!this.active)
            return

        const finished = reason === 'done'
        this.active = false
        this.paused = false
        this.controls.accelerating = 0
        this.controls.steering = 0
        this.controls.braking = 0
        document.documentElement.classList.remove('is-touring')

        if(finished)
        {
            this.game.achievements.setProgress('tour', 1)
            this.game.notifications.show('<div class="top"><div class="title">Tour finished</div></div><div class="bottom"><div class="description">You are in control again. Everything is open, so drive anywhere.</div></div>', 'chapter', 6, null, 'tour')
        }

        // The summary card was held back during the tour
        if(this.game.chapters.finalePending)
        {
            this.game.chapters.finalePending = false
            this.game.chapters.showFinale()
        }
    }

    togglePause()
    {
        if(!this.active)
            return
        this.paused = !this.paused
        this.pauseButton.textContent = this.paused ? 'Resume' : 'Pause'
    }

    skipAhead()
    {
        if(!this.active)
            return
        this.enterStop(Math.min(this.state.stop + 1, this.stops.length - 1), true)
    }

    /**
     * Go to stop `index`. `teleport` moves the car to the start of the leg that leads to it.
     */
    enterStop(index, teleport = false)
    {
        const state = this.state
        state.stop = index
        state.point = 0
        state.dwell = 0
        state.stuck = 0
        state.reverse = 0
        state.resets = 0
        state.arrived = false
        state.last = null

        const stop = this.stops[index]
        const leg = index > 0 ? this.legs[index - 1] : null

        // Caption
        this.captionElement.textContent = `${index + 1}. ${stop.title}: ${stop.line}`
        ;[ ...this.dotsElement.children ].forEach((dot, dotIndex) =>
        {
            dot.classList.toggle('is-done', dotIndex < index)
            dot.classList.toggle('is-current', dotIndex === index)
        })

        if(index === 0)
        {
            // First stop is the landing spawn: respawn there and park
            this.game.player.respawn('landing')
            state.arrived = true
            state.dwell = stop.dwell
            state.wait = 1.5
        }
        else if(teleport)
        {
            const start = leg.points[0]
            const next = leg.points[1]
            this.teleport(start, next)
            state.wait = 1.6
        }
    }

    /**
     * Fade out, put the car at `from` facing `towards`, fade in (same overlay as the respawn)
     */
    teleport(from, towards)
    {
        const angle = Math.atan2(towards[1] - from[1], towards[0] - from[0])
        this.game.overlay.show(() =>
        {
            this.game.physicalVehicle.moveTo(new this.game.player.position.constructor(from[0], 2.2, from[1]), - angle)
            this.game.overlay.hide()
        })
    }

    // ---------- Driving ----------

    update()
    {
        const controls = this.controls
        controls.accelerating = 0
        controls.steering = 0
        controls.braking = 0

        if(!this.active)
            return

        const state = this.state
        const delta = Math.min(this.game.ticker.delta, 0.1)

        // Hold still while paused or waiting for a teleport
        if(this.paused)
        {
            controls.braking = 1
            return
        }
        if(state.wait > 0)
        {
            state.wait -= delta
            controls.braking = 1
            return
        }

        // Parked at a chapter: caption time
        if(state.arrived)
        {
            controls.braking = 1
            state.dwell -= delta
            if(state.dwell <= 0)
            {
                if(state.stop >= this.stops.length - 1)
                    this.stop('done')
                else
                    this.enterStop(state.stop + 1)
            }
            return
        }

        const leg = this.legs[state.stop - 1]
        const points = leg.points
        const position = this.game.player.position
        const target = points[Math.min(state.point + 1, points.length - 1)]
        const isLast = state.point + 1 >= points.length - 1

        // Reached the waypoint
        const distance = Math.hypot(target[0] - position.x, target[1] - position.z)
        if(distance < (isLast ? REACH + 0.6 : REACH))
        {
            if(isLast)
            {
                state.arrived = true
                state.dwell = this.stops[state.stop].dwell
                controls.braking = 1
                return
            }
            state.point++
            return
        }

        // Steering towards the waypoint. Heading is atan2(forward.z, forward.x), a positive difference means turn right
        const heading = this.game.player.rotationY
        const wanted = Math.atan2(target[1] - position.z, target[0] - position.x)
        const difference = wrapAngle(wanted - heading)

        // Stuck: reverse for a moment with opposite steering, then give up and hop to the waypoint
        state.lastTime += delta
        if(state.last === null)
            state.last = [ position.x, position.z ]
        if(state.lastTime > STUCK_TIME)
        {
            const moved = Math.hypot(position.x - state.last[0], position.z - state.last[1])
            state.last = [ position.x, position.z ]
            state.lastTime = 0

            if(moved < 0.8)
            {
                state.resets++
                if(state.resets > 2)
                {
                    // Third time: hop over the problem
                    const next = points[Math.min(state.point + 1, points.length - 1)]
                    const after = points[Math.min(state.point + 2, points.length - 1)]
                    const angle = Math.atan2(after[1] - next[1], after[0] - next[0])
                    this.game.physicalVehicle.moveTo(new position.constructor(next[0], 2.2, next[1]), - angle)
                    state.point++
                    state.resets = 0
                    return
                }
                state.reverse = 1.1
            }
        }

        if(state.reverse > 0)
        {
            state.reverse -= delta
            controls.accelerating = -0.8
            controls.steering = Math.sign(difference) * 1
            return
        }

        // Facing away from the waypoint: back up while turning instead of making a wide arc into the scenery
        if(Math.abs(difference) > 2.2 && distance > 4)
        {
            controls.accelerating = -0.6
            controls.steering = Math.sign(difference)
            return
        }

        controls.steering = - Math.max(-1, Math.min(1, difference * 2.2))

        // Slow down in corners and when close to the end of the leg
        const turn = Math.abs(difference)
        let throttle = CRUISE
        if(turn > 0.5)
            throttle = 0.45
        if(turn > 1.1)
            throttle = 0.25
        if(isLast && distance < 7)
            throttle = Math.min(throttle, 0.4)
        controls.accelerating = throttle
    }
}
