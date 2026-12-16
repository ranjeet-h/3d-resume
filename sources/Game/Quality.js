import { Events } from './Events.js'
import { Game } from './Game.js'

export class Quality
{
    constructor()
    {
        this.game = Game.getInstance()

        this.events = new Events()

        const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
        // Lite mode (the low preset): phones, weak devices (4 GB of memory or less, 2 cores or less) and ?lite in the address
        const isWeak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)
        const asksLite = /[?&]lite\b/.test(location.search) || localStorage.getItem('liteMode') === '1'
        const saved = localStorage.getItem('liteMode') // the visitor's own choice wins over detection
        this.isLite = saved === '0' ? false : (isMobile || !!isWeak || asksLite)
        this.level = this.isLite ? 1 : 0 // 0 = highest quality

        // Debug
        if(this.game.debug.active)
        {
            const debugPanel = this.game.debug.panel.addFolder({
                title: '⚙️ Quality',
                expanded: false,
            })

            this.game.debug.addButtons(
                debugPanel,
                {
                    low: () =>
                    {
                        this.changeLevel(1)
                    },
                    high: () =>
                    {
                        this.changeLevel(0)
                    },
                },
                'change'
            )
        }
    }

    // Automatic quality governor: if the real frame rate stays under 50 fps for
    // ~4 s, step the quality down (resolution 1.5x, then 1x, then the low preset).
    // It never steps back up on its own, so it can't oscillate.
    startAuto()
    {
        if(this.autoStarted)
            return
        this.autoStarted = true

        const steps = [
            () => this.game.viewport.setPixelRatioMax(1.5),
            () => this.game.viewport.setPixelRatioMax(1),
            () => this.changeLevel(1),
        ]

        let step = 0
        let frames = 0
        let windowStart = 0
        let strikes = 0
        let warmupUntil = performance.now() + 8000 // ignore loading and shader warm-up

        const loop = (now) =>
        {
            if(step >= steps.length)
                return

            requestAnimationFrame(loop)

            if(document.hidden || now < warmupUntil)
            {
                windowStart = 0
                return
            }

            if(!windowStart)
            {
                windowStart = now
                frames = 0
                return
            }

            frames++
            const elapsed = now - windowStart
            if(elapsed < 2000)
                return

            const fps = frames * 1000 / elapsed
            windowStart = 0
            strikes = fps < 50 ? strikes + 1 : 0

            if(strikes >= 2)
            {
                strikes = 0
                // Skip steps that would change nothing (e.g. 1x screens)
                while(step < steps.length && steps[step++]() === false) {}
                warmupUntil = now + 3000 // let the new setting settle before measuring again
                this.autoLevel = step
            }
        }
        requestAnimationFrame(loop)
    }

    changeLevel(level = 0)
    {
        // Same
        if(level === this.level)
            return
            
        this.level = level
        this.events.trigger('change', [ this.level ])
    }
}