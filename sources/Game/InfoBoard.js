import * as THREE from 'three/webgpu'
import gsap from 'gsap'
import { Game } from './Game.js'
import { drawInfoCard } from './utilities/infoCard.js'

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

    draw()
    {
        drawInfoCard(this.context, this.canvas.width, this.canvas.height, this.content)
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
