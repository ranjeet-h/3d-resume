import { Game } from './Game.js'
import routeData from '../data/route.js'
import tourData from '../data/tour.js'
import chaptersData from '../data/chapters.js'
import boardsData from '../data/boards.js'

const REACH = 2.6 // Distance at which a waypoint counts as reached
const CRUISE = 0.78 // Throttle on straight lines
const STUCK_TIME = 2.2 // Seconds without moving before reversing
const WAYPOINT_PROGRESS_TIMEOUT = 10 // Seconds without getting meaningfully closer, including while looping
const ROUTE_DANGER_TIMEOUT = 1.2 // Ignore brief bumps, recover from sustained water entry or route departure
const MAX_ROUTE_RECOVERIES = 2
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
            <div class="tour-caption"><span class="tour-destination"></span><span class="tour-caption-text"></span></div>
        `
        this.game.domElement.append(this.element)

        this.captionElement = this.element.querySelector('.tour-caption')
        this.destinationElement = this.element.querySelector('.tour-destination')
        this.captionTextElement = this.element.querySelector('.tour-caption-text')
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

        this.resumeLink = document.createElement('a')
        this.resumeLink.className = 'resume-quick-link'
        this.resumeLink.href = './resume/'
        this.resumeLink.textContent = 'Résumé'
        this.resumeLink.setAttribute('aria-label', 'Open the plain résumé')
        this.game.domElement.append(this.resumeLink)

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
            if(event.target.closest('.tour, .tour-trigger, .resume-quick-link, .chapters, .js-menu-trigger, .js-map-trigger'))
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

        this.game.notifications.clear()

        const begin = () =>
        {
            this.active = true
            this.paused = false
            this.state = { stop: 0, point: 0, dwell: 0, wait: 0.8, stuck: 0, reverse: 0, resets: 0, last: null, lastTime: 0, bestDistance: Infinity, progressTime: 0, waypointRecoveries: 0, skippedWaypoints: 0, dangerTime: 0, routeRecoveries: 0 }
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
        this.restoreCamera()

        if(finished)
        {
            this.game.achievements.setProgress('tour', 1)
            this.game.notifications.show('<div class="top"><div class="title">Tour finished</div></div><div class="bottom"><div class="description">You are in control again. Everything is open, so drive anywhere.</div></div>', 'chapter', 6, null, 'tour')
        }
        else if(reason === 'route-failed')
        {
            this.game.notifications.show('<div class="top"><div class="title">Tour paused</div></div><div class="bottom"><div class="description">This route segment could not be completed. You are back in control; use the chapter guide to continue.</div></div>', 'chapter', 7, null, 'tour-route-failed')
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
        if(this.state.stop >= this.stops.length - 1)
            this.stop('button')
        else
            this.enterStop(this.state.stop + 1, true)
    }

    /**
     * Go to stop `index`. `teleport` moves the car to the start of the leg that leads to it.
     */
    enterStop(index, teleport = false)
    {
        this.restoreCamera()
        const state = this.state
        state.stop = index
        state.point = 0
        state.dwell = 0
        state.stuck = 0
        state.reverse = 0
        state.resets = 0
        state.arrived = false
        state.last = null
        state.bestDistance = Infinity
        state.progressTime = 0
        state.waypointRecoveries = 0
        state.skippedWaypoints = 0
        state.dangerTime = 0
        state.routeRecoveries = 0

        const stop = this.stops[index]
        const leg = index > 0 ? this.legs[index - 1] : null

        // Caption
        this.setCaption(index, false)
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
            state.dwell = Math.max(stop.dwell, Math.ceil(stop.line.length / 14))
            this.setCaption(index, true)
            state.wait = 1.5
        }
        else if(teleport)
        {
            this.game.notifications.clear()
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

        const segmentStart = points[state.point]
        const segmentLengthSquared = (target[0] - segmentStart[0]) ** 2 + (target[1] - segmentStart[1]) ** 2 || 1
        const segmentRatio = Math.max(0, Math.min(1, ((position.x - segmentStart[0]) * (target[0] - segmentStart[0]) + (position.z - segmentStart[1]) * (target[1] - segmentStart[1])) / segmentLengthSquared))
        const crossTrack = Math.hypot(position.x - (segmentStart[0] + (target[0] - segmentStart[0]) * segmentRatio), position.z - (segmentStart[1] + (target[1] - segmentStart[1]) * segmentRatio))
        if(position.y < 0.2 || crossTrack > 10)
            state.dangerTime += delta
        else
            state.dangerTime = 0

        if(state.dangerTime >= ROUTE_DANGER_TIMEOUT)
        {
            if(!this.recoverRoute(state, points))
            {
                this.stop('route-failed')
                return
            }
            return
        }
        if(distance < (isLast ? REACH + 0.6 : REACH))
        {
            if(isLast)
            {
                state.arrived = true
                state.dwell = Math.max(this.stops[state.stop].dwell, Math.ceil(this.stops[state.stop].line.length / 14))
                this.setCaption(state.stop, true)
                this.frameStop(state.stop)
                controls.braking = 1
                return
            }
            state.point++
            state.bestDistance = Infinity
            state.progressTime = 0
            state.waypointRecoveries = 0
            return
        }

        // Detect loops as well as stationary collisions. Only meaningful distance reduction resets this clock.
        if(distance < state.bestDistance - 0.6)
        {
            state.bestDistance = distance
            state.progressTime = 0
            state.waypointRecoveries = 0
        }
        else
            state.progressTime += delta

        if(state.progressTime >= WAYPOINT_PROGRESS_TIMEOUT && state.reverse <= 0)
        {
            state.progressTime = 0
            state.waypointRecoveries++
            if(state.waypointRecoveries <= 2)
            {
                state.reverse = 1.1
            }
            else if(!isLast && state.skippedWaypoints < 3)
            {
                state.point++
                state.skippedWaypoints++
                state.bestDistance = Infinity
                state.waypointRecoveries = 0
                return
            }
            else
            {
                this.stop('route-failed')
                return
            }
        }

        // Steering towards the waypoint. Heading is atan2(forward.z, forward.x), a positive difference means turn right
        const heading = this.game.player.rotationY
        const wanted = Math.atan2(target[1] - position.z, target[0] - position.x)
        const difference = wrapAngle(wanted - heading)

        // Stationary recovery remains a quick response; the progress timer above also catches circular motion.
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
                // Reverse briefly; waypoint advancement is handled only by proximity or the bounded progress guard.
                if(state.resets > 2)
                    state.resets = 0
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

    setCaption(index, arrived)
    {
        const stop = this.stops[index]
        this.destinationElement.textContent = arrived
            ? `${index + 1} / ${this.stops.length} · ${stop.title}`
            : `On the way · ${stop.title}`
        this.captionTextElement.textContent = arrived ? stop.line : stop.travel
        this.element.classList.toggle('is-arrived', arrived)
        const finishButton = this.element.querySelector('.js-tour-next')
        const finalStop = index === this.stops.length - 1
        finishButton.textContent = finalStop ? 'End tour' : 'Skip ahead'
        finishButton.setAttribute('aria-label', finalStop ? 'End the tour without marking it complete' : 'Skip to the next stop')
    }

    frameStop(index)
    {
        const stop = this.stops[index]
        const vehicle = this.game.physicalVehicle

        // Skills and Proof require a tight U-turn. Hire Me arrives facing a blocked wall, so park toward the open +z lane.
        if(stop.chapter === 'skills' || stop.chapter === 'proof' || stop.chapter === 'hire')
        {
            let targetHeading = Math.PI * 0.5
            if(stop.chapter !== 'hire')
            {
                const points = this.legs[index]?.points
                if(points?.length > 1)
                {
                    const from = points[0]
                    const next = points[1]
                    targetHeading = Math.atan2(next[1] - from[1], next[0] - from[0])
                }
            }

            const difference = wrapAngle(targetHeading - this.game.player.rotationY)
            if(Math.abs(difference) > 0.35)
                vehicle.moveTo(vehicle.position.clone(), -targetHeading)
        }

        const chapter = chaptersData.find(item => item.id === stop.chapter)
        const board = [ 'skills', 'hire' ].includes(stop.chapter)
            ? boardsData.find(item => item.id === stop.chapter)
            : null
        const subject = board || chapter?.target || this.game.respawns.getByName(chapter?.area)?.position
        if(!subject)
            return

        const focus = this.game.view.focusPoint
        this.cameraRestoreState = {
            isTracking: focus.isTracking,
            magnetActive: focus.magnet.active
        }
        focus.isTracking = false
        focus.magnet.active = false
        focus.position.x = (this.game.player.position.x + subject.x) * 0.5
        focus.position.z = (this.game.player.position.z + subject.z) * 0.5
    }

    restoreCamera()
    {
        if(!this.cameraRestoreState)
            return

        const focus = this.game.view.focusPoint
        focus.isTracking = this.cameraRestoreState.isTracking
        focus.magnet.active = this.cameraRestoreState.magnetActive
        this.cameraRestoreState = null
    }

    recoverRoute(state, points)
    {
        state.dangerTime = 0
        state.routeRecoveries++
        if(state.routeRecoveries > MAX_ROUTE_RECOVERIES)
            return false

        // Leave a bad segment behind, but stop one waypoint short of the destination so arrival is earned in motion.
        const candidateIndex = Math.min(state.point + 2, points.length - 2)
        if(candidateIndex <= state.point || candidateIndex >= points.length - 1)
            return false

        const from = points[candidateIndex]
        const towards = points[candidateIndex + 1]
        state.point = candidateIndex - 1
        state.last = null
        state.lastTime = 0
        state.bestDistance = Infinity
        state.progressTime = 0
        state.waypointRecoveries = 0
        state.reverse = 0
        state.resets = 0
        state.wait = 1.2
        this.teleport(from, towards)
        return true
    }
}
