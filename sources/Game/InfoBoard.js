import * as THREE from 'three/webgpu'
import gsap from 'gsap'
import { Game } from './Game.js'

/**
 * A floating information panel drawn on a canvas (title, subtitle, bullets, chips).
 * Used for the career job boards, and reusable for education / impact signs.
 * It is a single plane with one draw call, hidden (not rendered) when faded out.
 */
export class InfoBoard
{
    static PX_PER_UNIT = 160

    constructor({
        width = 7,
        height = 4.4,
        title = '',
        subtitle = '',
        meta = '',
        bullets = [],
        chips = [],
        accent = '#b65fff',
        position = new THREE.Vector3(),
        yaw = Math.PI * 0.25 // Faces the default camera (azimuth 45deg)
    } = {})
    {
        this.game = Game.getInstance()

        this.width = width
        this.height = height
        this.content = { title, subtitle, meta, bullets, chips, accent }
        this.shown = false

        this.setTexture()
        this.setMesh(position, yaw)

        // Draw now, and again when the fonts are ready (first draw may use the fallback font)
        this.draw()
        if(document.fonts && document.fonts.load)
        {
            Promise.all([
                document.fonts.load('700 40px "Pally-Bold"'),
                document.fonts.load('500 40px "Pally-Medium"')
            ]).then(() => this.draw()).catch(() => {})
        }
    }

    setTexture()
    {
        this.canvas = document.createElement('canvas')
        this.canvas.width = Math.round(this.width * InfoBoard.PX_PER_UNIT)
        this.canvas.height = Math.round(this.height * InfoBoard.PX_PER_UNIT)
        this.context = this.canvas.getContext('2d')

        this.texture = new THREE.CanvasTexture(this.canvas)
        this.texture.colorSpace = THREE.SRGBColorSpace
        this.texture.minFilter = THREE.LinearFilter
        this.texture.magFilter = THREE.LinearFilter
        this.texture.generateMipmaps = false
    }

    setMesh(position, yaw)
    {
        this.material = new THREE.MeshBasicNodeMaterial({
            map: this.texture,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false,
            opacity: 0
        })

        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), this.material)
        this.mesh.position.copy(position)
        this.mesh.rotation.y = yaw
        this.mesh.visible = false
        this.mesh.castShadow = false
        this.mesh.receiveShadow = false
        this.mesh.renderOrder = 5
        this.game.scene.add(this.mesh)

        this.baseScale = 1
    }

    roundedRect(x, y, w, h, r)
    {
        const c = this.context
        c.beginPath()
        c.moveTo(x + r, y)
        c.arcTo(x + w, y, x + w, y + h, r)
        c.arcTo(x + w, y + h, x, y + h, r)
        c.arcTo(x, y + h, x, y, r)
        c.arcTo(x, y, x + w, y, r)
        c.closePath()
    }

    wrap(text, maxWidth)
    {
        const words = text.split(' ')
        const lines = []
        let line = ''

        for(const word of words)
        {
            const test = line ? `${line} ${word}` : word
            if(this.context.measureText(test).width > maxWidth && line)
            {
                lines.push(line)
                line = word
            }
            else
                line = test
        }
        if(line)
            lines.push(line)

        return lines
    }

    draw()
    {
        const c = this.context
        const W = this.canvas.width
        const H = this.canvas.height
        const { title, subtitle, meta, bullets, chips, accent } = this.content
        const pad = 44

        c.clearRect(0, 0, W, H)

        // Panel
        this.roundedRect(6, 6, W - 12, H - 12, 36)
        c.fillStyle = '#1d1721'
        c.fill()
        c.lineWidth = 6
        c.strokeStyle = accent
        c.stroke()

        // Accent stripe
        c.save()
        this.roundedRect(6, 6, W - 12, H - 12, 36)
        c.clip()
        c.fillStyle = accent
        c.fillRect(6, 6, 20, H - 12)
        c.restore()

        const left = pad + 22
        const maxWidth = W - left - pad
        let y = pad + 56

        c.textBaseline = 'alphabetic'
        c.textAlign = 'left'

        // Title
        c.fillStyle = '#ffffff'
        c.font = '700 62px "Pally-Bold", "Nunito", sans-serif'
        c.fillText(title, left, y)

        // Subtitle (role + dates)
        y += 50
        c.fillStyle = accent
        c.font = '700 38px "Pally-Bold", "Nunito", sans-serif'
        c.fillText(subtitle, left, y)

        // Meta (location)
        if(meta)
        {
            y += 42
            c.fillStyle = 'rgba(255, 255, 255, 0.6)'
            c.font = '500 32px "Pally-Medium", "Nunito", sans-serif'
            c.fillText(meta, left, y)
        }

        // Bullets
        y += 30
        c.font = '500 34px "Pally-Medium", "Nunito", sans-serif'
        for(const bullet of bullets)
        {
            const lines = this.wrap(bullet, maxWidth - 36)
            y += 44

            c.fillStyle = accent
            c.beginPath()
            c.arc(left + 8, y - 11, 6, 0, Math.PI * 2)
            c.fill()

            c.fillStyle = '#f4ecff'
            for(let i = 0; i < lines.length; i++)
            {
                c.fillText(lines[i], left + 36, y)
                if(i < lines.length - 1)
                    y += 39
            }
        }

        // Chips (bottom, wrapping to a second row if needed)
        if(chips.length)
        {
            c.font = '700 30px "Pally-Bold", "Nunito", sans-serif'
            const chipHeight = 50
            const gap = 12
            let x = left
            let rowY = H - pad - chipHeight

            const widths = chips.map(chip => c.measureText(chip).width + 36)
            const total = widths.reduce((a, b) => a + b + gap, -gap)
            if(total > maxWidth)
                rowY -= chipHeight + gap

            chips.forEach((chip, i) =>
            {
                if(x + widths[i] > left + maxWidth)
                {
                    x = left
                    rowY += chipHeight + gap
                }

                this.roundedRect(x, rowY, widths[i], chipHeight, 25)
                c.fillStyle = 'rgba(255, 255, 255, 0.12)'
                c.fill()

                c.fillStyle = '#ffffff'
                c.fillText(chip, x + 18, rowY + 35)
                x += widths[i] + gap
            })
        }

        this.texture.needsUpdate = true
    }

    show()
    {
        if(this.shown)
            return

        this.shown = true
        this.mesh.visible = true
        gsap.to(this.material, { opacity: 1, duration: 0.45, ease: 'power2.out', overwrite: true })
        gsap.fromTo(this.mesh.scale, { x: 0.85, y: 0.85, z: 0.85 }, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'back.out(1.7)', overwrite: true })
    }

    hide()
    {
        if(!this.shown)
            return

        this.shown = false
        gsap.to(this.material, {
            opacity: 0,
            duration: 0.3,
            ease: 'power2.in',
            overwrite: true,
            onComplete: () =>
            {
                if(!this.shown)
                    this.mesh.visible = false
            }
        })
    }
}
