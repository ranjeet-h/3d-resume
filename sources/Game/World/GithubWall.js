import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import githubData from '../../data/github.js'

// Where the wall stands (world x, z), and the size of one bar cell
const POSITION = { x: 70.2, z: 26.6 } // On the open pavement just south of the big numerals
const CELL = 0.2
const MAX_HEIGHT = 2.6

/**
 * "Contribution wall": the last 12 months of GitHub activity (data/github.js, a snapshot made by
 * `npm run github-stats`) as a 3D bar chart, one bar per day. Pure decoration, one instanced mesh.
 */
export class GithubWall
{
    constructor()
    {
        this.game = Game.getInstance()

        this.group = new THREE.Group()
        this.group.position.set(POSITION.x, 0, POSITION.z)
        this.group.rotation.y = Math.PI * 0.25 // Faces the default camera, the weeks run from screen-left to screen-right
        this.group.scale.setScalar(0.7)
        this.group.visible = false
        this.game.scene.add(this.group)

        const weeks = githubData.weeks
        const width = weeks.length * CELL

        // Plinth
        const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(width + 0.5, 0.3, 7 * CELL + 0.5),
            new THREE.MeshLambertNodeMaterial({ color: '#d9cdb8' })
        )
        plinth.position.y = 0.15
        this.group.add(plinth)

        // Bars
        const max = Math.max(...weeks.flat(), 1)
        const colors = [ '#ece4f5', '#cdb4f2', '#a572e8', '#7a3ad0', '#4b1f94' ]
        const geometry = new THREE.BoxGeometry(CELL * 0.82, 1, CELL * 0.82)
        geometry.translate(0, 0.5, 0)
        const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertNodeMaterial({ color: '#ffffff' }), weeks.length * 7)

        const matrix = new THREE.Matrix4()
        const color = new THREE.Color()
        let index = 0
        weeks.forEach((week, weekIndex) =>
        {
            for(let day = 0; day < 7; day++)
            {
                const count = week[day] ?? 0
                const ratio = Math.sqrt(count / max)
                const height = 0.05 + ratio * MAX_HEIGHT
                const level = count === 0 ? 0 : Math.min(4, 1 + Math.floor(ratio * 4))
                matrix.makeScale(1, height, 1)
                matrix.setPosition(
                    (weekIndex - (weeks.length - 1) / 2) * CELL,
                    0.3,
                    (day - 3) * CELL
                )
                mesh.setMatrixAt(index, matrix)
                mesh.setColorAt(index, color.set(colors[level]))
                index++
            }
        })
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
        this.group.add(mesh)

        // Title sign in front of the plinth
        const sign = this.createSign()
        sign.position.set(0, 0.62, 7 * CELL * 0.5 + 0.55)
        sign.rotation.x = -0.4
        this.group.add(sign)

        this.revealed = false
        this.game.ticker.events.on('tick', () =>
        {
            const revealed = this.game.reveal.step === 2
            if(revealed !== this.revealed)
            {
                this.revealed = revealed
                this.group.visible = revealed
            }
        }, 12)
    }

    createSign()
    {
        const canvas = document.createElement('canvas')
        canvas.width = 1024
        canvas.height = 220
        const context = canvas.getContext('2d')
        const draw = () =>
        {
            context.clearRect(0, 0, canvas.width, canvas.height)
            context.fillStyle = '#1d1721'
            context.beginPath()
            context.roundRect(0, 0, canvas.width, canvas.height, 36)
            context.fill()
            context.fillStyle = '#ffd35a'
            context.font = '700 44px "Nunito", sans-serif'
            context.textBaseline = 'middle'
            context.fillText('GITHUB, LAST 12 MONTHS', 44, 62)
            context.fillStyle = '#ffffff'
            context.font = '700 84px "Pally-Bold", "Nunito", sans-serif'
            context.fillText(`${githubData.total.toLocaleString('en-US')} contributions`, 44, 144)
            texture.needsUpdate = true
        }
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        draw()
        if(document.fonts && document.fonts.load)
            document.fonts.load('700 40px "Pally-Bold"').then(draw).catch(() => {})

        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(3.4, 3.4 * 220 / 1024),
            new THREE.MeshBasicMaterial({ map: texture, transparent: true })
        )
        return mesh
    }
}
