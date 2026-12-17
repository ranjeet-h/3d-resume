import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import { roundedRect } from '../utilities/infoCard.js'
import { scoreboardSlides } from '../../data/boards.js'

// Face of the scoreboard in the local space of the screen group (measured on areas.glb)
const FACE = { x: -1.9, y: 2.5, z: 0.6, width: 4.7, height: 2.9 }

const HOLD = 4.6 // seconds a slide stays
const SLIDE = 0.8 // seconds of the sliding transition

const easeInOut = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

/**
 * Details of the resume shown on the neon scoreboard of the bowling lane, with sliding transitions.
 * While somebody plays (pins down, ball moving) it fades away to reveal the pin display, and comes back
 * once the lane is reset.
 */
export class ScoreboardSlides
{
    constructor(screenGroup)
    {
        this.game = Game.getInstance()
        this.slides = scoreboardSlides
        this.index = 0
        this.next = 1
        this.timer = 0
        this.transition = 1 // 0 -> 1 while sliding, 1 = at rest
        this.visibility = 1
        this.targetVisibility = 1
        this.needsDraw = true

        const pxPerUnit = 250
        this.canvas = document.createElement('canvas')
        this.canvas.width = Math.round(FACE.width * pxPerUnit)
        this.canvas.height = Math.round(FACE.height * pxPerUnit)
        this.context = this.canvas.getContext('2d')

        this.texture = new THREE.CanvasTexture(this.canvas)
        this.texture.colorSpace = THREE.SRGBColorSpace
        this.texture.generateMipmaps = false
        this.texture.minFilter = THREE.LinearFilter
        this.texture.magFilter = THREE.LinearFilter

        this.material = new THREE.MeshBasicNodeMaterial({ map: this.texture, toneMapped: false, transparent: true, depthWrite: false })
        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(FACE.width, FACE.height), this.material)
        this.mesh.position.set(FACE.x, FACE.y, FACE.z)
        this.mesh.renderOrder = 5
        screenGroup.add(this.mesh)

        this.draw()

        if(document.fonts?.load)
        {
            Promise.all([ document.fonts.load('700 40px "Pally-Bold"'), document.fonts.load('500 40px "Pally-Medium"') ])
                .then(() => { this.needsDraw = true })
                .catch(() => {})
        }
    }

    // Jump to a slide (tests and debugging). `progress` between 0 and 1 freezes a sliding transition halfway.
    show(index, progress = null)
    {
        this.index = index % this.slides.length
        this.next = (this.index + 1) % this.slides.length
        this.timer = 0
        this.transition = progress === null ? 1 : progress
        this.paused = progress !== null
        this.targetVisibility = 1
        this.visibility = 1
        this.material.opacity = 1
        this.mesh.visible = true
        this.draw()
    }

    // Playing mode hides the slides (pin display visible), idle mode shows them
    setPlaying(playing)
    {
        this.targetVisibility = playing ? 0 : 1
    }

    update(delta)
    {
        if(this.paused)
            return

        // Fade in or out
        const previous = this.visibility
        this.visibility += (this.targetVisibility - this.visibility) * Math.min(1, delta * 5)
        if(Math.abs(this.targetVisibility - this.visibility) < 0.01)
            this.visibility = this.targetVisibility

        // Hidden during the intro (plain material, ignores the reveal mask)
        const visible = this.visibility > 0 && this.game.reveal.step === 2
        this.mesh.visible = visible
        if(!visible)
            return

        if(previous !== this.visibility)
            this.material.opacity = this.visibility

        // Advance the slide timeline
        if(this.transition < 1)
        {
            this.transition = Math.min(1, this.transition + delta / SLIDE)
            if(this.transition === 1)
            {
                this.index = this.next
                this.timer = 0
            }
            this.needsDraw = true
        }
        else
        {
            this.timer += delta
            if(this.timer > HOLD)
            {
                this.next = (this.index + 1) % this.slides.length
                this.transition = 0
            }
            this.needsDraw = true // the progress bar moves
        }

        if(this.needsDraw)
            this.draw()
    }

    draw()
    {
        this.needsDraw = false
        const c = this.context
        const { width: W, height: H } = this.canvas

        // Background: deep navy with a soft neon frame
        const background = c.createLinearGradient(0, 0, W, H)
        background.addColorStop(0, '#120c26')
        background.addColorStop(1, '#1f1240')
        c.fillStyle = background
        c.fillRect(0, 0, W, H)

        const current = this.slides[this.index]
        const progress = easeInOut(this.transition)

        c.save()
        c.beginPath()
        c.rect(0, 0, W, H)
        c.clip()

        if(this.transition < 1)
        {
            const outgoing = this.slides[this.index]
            const incoming = this.slides[this.next]

            c.globalAlpha = 1 - progress
            this.drawSlide(outgoing, - progress * W * 0.6)
            c.globalAlpha = progress
            this.drawSlide(incoming, (1 - progress) * W * 0.6)
            c.globalAlpha = 1
        }
        else
        {
            this.drawSlide(current, 0)
        }
        c.restore()

        // Frame glow
        const accent = this.transition < 1 ? this.slides[this.next].accent : current.accent
        c.strokeStyle = accent
        c.lineWidth = 6
        c.globalAlpha = 0.9
        roundedRect(c, 5, 5, W - 10, H - 10, 26)
        c.stroke()
        c.globalAlpha = 1

        // Progress bar and dots
        const hold = this.transition < 1 ? 1 : Math.min(1, this.timer / HOLD)
        c.fillStyle = 'rgba(255,255,255,0.12)'
        c.fillRect(54, H - 38, W - 108, 8)
        c.fillStyle = accent
        c.fillRect(54, H - 38, (W - 108) * hold, 8)

        const shown = this.transition < 1 && progress > 0.5 ? this.next : this.index
        for(let i = 0; i < this.slides.length; i++)
        {
            c.fillStyle = i === shown ? accent : 'rgba(255,255,255,0.3)'
            c.beginPath()
            c.arc(W - 70 - (this.slides.length - 1 - i) * 26, 50, i === shown ? 9 : 6, 0, Math.PI * 2)
            c.fill()
        }

        this.texture.needsUpdate = true
    }

    drawSlide(slide, offsetX)
    {
        const c = this.context
        const { width: W, height: H } = this.canvas
        const left = 64 + offsetX
        const bold = '700 {s}px "Pally-Bold", "Nunito", sans-serif'
        const medium = '500 {s}px "Pally-Medium", "Nunito", sans-serif'
        const font = (template, size) => template.replace('{s}', size)

        c.textBaseline = 'alphabetic'
        c.textAlign = 'left'

        // Kicker
        c.fillStyle = slide.accent
        c.font = font(bold, 42)
        c.fillText(slide.kicker, left, 100)
        c.fillRect(left, 118, 120, 7)

        if(slide.kind === 'intro')
        {
            c.fillStyle = '#ffffff'
            c.font = font(bold, slide.title.length > 20 ? 78 : 92)
            c.fillText(slide.title, left, 260)
            c.fillStyle = slide.accent
            c.font = font(bold, slide.subtitle.length > 30 ? 46 : 58)
            c.fillText(slide.subtitle, left, 340)
            c.fillStyle = '#d8d0f2'
            c.font = font(medium, 40)
            slide.lines.forEach((line, i) => c.fillText(line, left, 430 + i * 56))
        }
        else if(slide.kind === 'stats')
        {
            c.fillStyle = '#ffffff'
            c.font = font(bold, 56)
            c.fillText(slide.title, left, 200)

            const columnWidth = (W - 128) / slide.stats.length
            slide.stats.forEach((stat, i) =>
            {
                const x = left + i * columnWidth
                c.fillStyle = slide.accent
                let valueSize = 150
                c.font = font(bold, valueSize)
                while(c.measureText(stat.value).width > columnWidth - 36 && valueSize > 72)
                {
                    valueSize -= 6
                    c.font = font(bold, valueSize)
                }
                c.fillText(stat.value, x, 400, columnWidth - 36)

                c.fillStyle = '#d8d0f2'
                c.font = font(medium, 32)
                const words = stat.label.split(' ')
                let line = ''
                let y = 456
                for(const word of words)
                {
                    const test = line ? `${line} ${word}` : word
                    if(c.measureText(test).width > columnWidth - 40 && line)
                    {
                        c.fillText(line, x, y)
                        line = word
                        y += 40
                    }
                    else
                        line = test
                }
                c.fillText(line, x, y)
            })
        }
        else if(slide.kind === 'timeline')
        {
            c.fillStyle = '#ffffff'
            c.font = font(bold, 56)
            c.fillText(slide.title, left, 200)

            const y = 400
            const span = W - 128 - 120
            c.strokeStyle = 'rgba(255,255,255,0.35)'
            c.lineWidth = 8
            c.beginPath()
            c.moveTo(left, y)
            c.lineTo(left + span + 40, y)
            c.stroke()

            slide.steps.forEach((step, i) =>
            {
                const x = left + (span / (slide.steps.length - 1)) * i
                c.fillStyle = i === slide.steps.length - 1 ? '#ffffff' : slide.accent
                c.beginPath()
                c.arc(x + 20, y, 20, 0, Math.PI * 2)
                c.fill()
                c.textAlign = 'center'
                c.fillStyle = slide.accent
                c.font = font(bold, 54)
                c.fillText(step.year, x + 20, y - 56)
                c.fillStyle = '#ffffff'
                c.font = font(medium, 38)
                c.fillText(step.name, x + 20, y + 80)
                c.textAlign = 'left'
            })
        }
        else if(slide.kind === 'chips')
        {
            c.fillStyle = '#ffffff'
            c.font = font(bold, 56)
            c.fillText(slide.title, left, 200)

            c.font = font(bold, 40)
            let x = left
            let y = 290
            for(const chip of slide.chips)
            {
                const width = c.measureText(chip).width + 52
                if(x + width > W - 64)
                {
                    x = left
                    y += 100
                }
                c.fillStyle = 'rgba(255,255,255,0.1)'
                roundedRect(c, x, y, width, 70, 35)
                c.fill()
                c.strokeStyle = slide.accent
                c.lineWidth = 3
                c.stroke()
                c.fillStyle = '#ffffff'
                c.fillText(chip, x + 26, y + 49)
                x += width + 20
            }
        }
        else if(slide.kind === 'list')
        {
            c.fillStyle = '#ffffff'
            c.font = font(bold, 56)
            c.fillText(slide.title, left, 200)

            c.font = font(medium, 44)
            slide.lines.forEach((line, i) =>
            {
                c.fillStyle = slide.accent
                c.beginPath()
                c.arc(left + 12, 300 + i * 78 - 14, 10, 0, Math.PI * 2)
                c.fill()
                c.fillStyle = '#ece6ff'
                c.fillText(line, left + 44, 300 + i * 78)
            })
        }
    }
}
