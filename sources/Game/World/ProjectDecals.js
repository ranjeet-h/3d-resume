import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import projectsData from '../../data/projects.js'

// Row of ground decals on the open pavement of the projects plaza: centre, and direction (screen-left to screen-right)
const ROW = { x: 33.5, z: 16.0, spacing: 2.05 }
const DIRECTION = new THREE.Vector3(1, 0, 0)
const RADIUS = 0.92
const SELECT_RADIUS = 1.12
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
            material.opacity = index === 0 ? 1 : 0.72
            const mesh = new THREE.Mesh(geometry, material)
            mesh.rotation.x = - Math.PI * 0.5
            mesh.rotation.z = Math.PI * 0.25 // Text reads upright for the default camera
            mesh.position.set(position.x, 0.04, position.z)
            if(index === 0)
                mesh.scale.setScalar(1.12)
            this.group.add(mesh)
            this.items.push({ index, position, mesh, material, near: false })
        })

        this.current = 0
        this.revealed = false
        this.game.ticker.events.on('tick', () => this.update(), 12)
    }

    createTexture(project, index)
    {
        const size = 512
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const c = canvas.getContext('2d')
        const accent = ACCENTS[index % ACCENTS.length]
        const draw = () =>
        {
            c.clearRect(0, 0, size, size)
            c.fillStyle = '#211a31'
            c.beginPath()
            for(let i = 0; i < 6; i++)
            {
                const angle = Math.PI / 3 * i - Math.PI / 6
                const x = size / 2 + Math.cos(angle) * (size / 2 - 10)
                const y = size / 2 + Math.sin(angle) * (size / 2 - 10)
                if(i === 0) c.moveTo(x, y)
                else c.lineTo(x, y)
            }
            c.closePath()
            c.fill()
            c.strokeStyle = accent
            c.lineWidth = 12
            c.stroke()
            c.beginPath(); c.arc(size / 2, size / 2, size / 2 - 36, 0, Math.PI * 2); c.stroke()

            c.fillStyle = accent
            c.font = '900 74px "Pally-Bold", "Nunito", sans-serif'
            c.textAlign = 'center'
            c.textBaseline = 'middle'
            c.fillText(String(index + 1).padStart(2, '0'), size / 2, 105)

            // A simple vector mark gives each pad a visual identity as well as a title.
            c.lineWidth = 10
            c.lineCap = 'round'
            c.strokeStyle = accent
            c.beginPath()
            if(project.title.toLowerCase().includes('narrator'))
            {
                c.arc(size / 2, 222, 42, Math.PI, Math.PI * 2)
                c.moveTo(214, 222); c.lineTo(214, 264)
                c.moveTo(298, 222); c.lineTo(298, 264)
                c.moveTo(225, 244); c.lineTo(245, 244); c.lineTo(257, 226); c.lineTo(272, 261); c.lineTo(287, 239)
            }
            else if(project.title.toLowerCase().includes('cloudraid'))
            {
                c.arc(size / 2, 237, 48, Math.PI, Math.PI * 2)
                c.lineTo(301, 257); c.lineTo(211, 257); c.closePath()
                c.moveTo(232, 285); c.lineTo(280, 285)
            }
            else if(project.title.toLowerCase().includes('provenance'))
            {
                c.rect(220, 194, 70, 70)
                c.moveTo(230, 232); c.lineTo(246, 248); c.lineTo(280, 212)
            }
            else
            {
                c.roundRect(220, 194, 70, 70, 12)
                c.moveTo(236, 230); c.lineTo(252, 246); c.lineTo(278, 210)
            }
            c.stroke()

            c.fillStyle = '#ffffff'
            const lines = project.titleSmall ?? [ project.title ]
            let fontSize = 40
            c.font = `700 ${fontSize}px "Pally-Bold", "Nunito", sans-serif`
            while(Math.max(...lines.map(line => c.measureText(line).width)) > 390 && fontSize > 25)
            {
                fontSize -= 2
                c.font = `700 ${fontSize}px "Pally-Bold", "Nunito", sans-serif`
            }
            lines.forEach((line, lineIndex) => c.fillText(line, size / 2, 340 + lineIndex * (fontSize + 4)))

            c.fillStyle = 'rgba(255, 255, 255, 0.78)'
            c.font = '800 22px "Pally-Bold", "Nunito", sans-serif'
            c.fillText('DRIVE OVER TO SELECT', size / 2, 440, 370)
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
        if(this.area.navigation.index !== this.current)
        {
            const previous = this.items[this.current]
            if(previous)
            {
                previous.mesh.scale.setScalar(1)
                previous.material.opacity = previous.near ? 1 : 0.72
            }
            this.current = this.area.navigation.index
            const selected = this.items[this.current]
            selected?.mesh.scale.setScalar(1.12)
            if(selected)
                selected.material.opacity = 1
        }

        for(const item of this.items)
        {
            const near = Math.hypot(player.x - item.position.x, player.z - item.position.z) < SELECT_RADIUS
            const entered = near && !item.near
            if(near !== item.near)
            {
                item.near = near
                item.material.opacity = near || item.index === this.current ? 1 : 0.72
                item.mesh.scale.setScalar(item.index === this.current ? 1.12 : 1)
            }
            if(entered && this.area.navigation.index !== item.index)
            {
                const previous = this.items[this.current]
                if(previous)
                {
                    previous.mesh.scale.setScalar(1)
                    previous.material.opacity = previous.near ? 1 : 0.72
                }
                this.current = item.index
                item.mesh.scale.setScalar(1.12)
                item.material.opacity = 1
                this.area.changeProject(item.index, item.index > this.area.navigation.index ? 2 : 1)
            }
        }
    }
}
