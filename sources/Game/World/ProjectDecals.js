import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import projectsData from '../../data/projects.js'

// Row of ground decals on the open pavement of the projects plaza: centre, and direction (screen-left to screen-right)
const ROW = { x: 31.6, z: 16.2, spacing: 2.0 }
const DIRECTION = new THREE.Vector3(Math.SQRT1_2, 0, - Math.SQRT1_2)
const RADIUS = 0.95
const SELECT_RADIUS = 1.25
const ACCENTS = [ '#8a3ff0', '#ff8039', '#1fa7e8', '#1fb87a', '#e0518f' ]

/**
 * One flat painted disc per featured project, printed on the pavement (no collision, so nothing can block the road).
 * Driving over one shows that project on the board.
 */
export class ProjectDecals
{
    constructor(area)
    {
        this.game = Game.getInstance()
        this.area = area

        this.group = new THREE.Group()
        this.group.visible = false
        this.game.scene.add(this.group)

        this.items = []
        const geometry = new THREE.CircleGeometry(RADIUS, 40)

        projectsData.forEach((project, index) =>
        {
            const position = new THREE.Vector3(ROW.x, 0, ROW.z).addScaledVector(DIRECTION, (index - (projectsData.length - 1) / 2) * ROW.spacing)
            const texture = this.createTexture(project, index)
            const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
            const mesh = new THREE.Mesh(geometry, material)
            mesh.rotation.x = - Math.PI * 0.5
            mesh.rotation.z = Math.PI * 0.25 // Text reads upright for the default camera
            mesh.position.set(position.x, 0.04, position.z)
            this.group.add(mesh)
            this.items.push({ index, position, mesh, material })
        })

        this.current = -1
        this.revealed = false
        this.game.ticker.events.on('tick', () => this.update(), 12)
    }

    createTexture(project, index)
    {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const c = canvas.getContext('2d')
        const accent = ACCENTS[index % ACCENTS.length]
        const draw = () =>
        {
            c.clearRect(0, 0, size, size)
            c.fillStyle = 'rgba(29, 23, 33, 0.9)'
            c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2); c.fill()
            c.strokeStyle = accent
            c.lineWidth = 14
            c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 14, 0, Math.PI * 2); c.stroke()

            c.fillStyle = accent
            c.font = '700 84px "Pally-Bold", "Nunito", sans-serif'
            c.textAlign = 'center'
            c.textBaseline = 'middle'
            c.fillText(String(index + 1), size / 2, 74)

            c.fillStyle = '#ffffff'
            const lines = project.titleSmall ?? [ project.title ]
            let fontSize = 36
            c.font = `700 ${fontSize}px "Pally-Bold", "Nunito", sans-serif`
            while(Math.max(...lines.map(line => c.measureText(line).width)) > 170 && fontSize > 18)
            {
                fontSize -= 2
                c.font = `700 ${fontSize}px "Pally-Bold", "Nunito", sans-serif`
            }
            lines.forEach((line, lineIndex) => c.fillText(line, size / 2, 142 + lineIndex * (fontSize + 4)))
            texture.needsUpdate = true
        }
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        draw()
        if(document.fonts && document.fonts.load)
            document.fonts.load('700 40px "Pally-Bold"').then(draw).catch(() => {})
        return texture
    }

    update()
    {
        const revealed = this.game.reveal.step === 2
        if(revealed !== this.revealed)
        {
            this.revealed = revealed
            this.group.visible = revealed
        }
        if(!revealed || !this.area.isIn)
            return

        const player = this.game.player.position
        for(const item of this.items)
        {
            const near = Math.hypot(player.x - item.position.x, player.z - item.position.z) < SELECT_RADIUS
            item.material.opacity = near ? 1 : 0.88
            if(near && this.current !== item.index)
            {
                this.current = item.index
                if(this.area.navigation.index !== item.index)
                    this.area.changeProject(item.index, item.index > this.area.navigation.index ? 2 : 1)
            }
        }
    }
}
