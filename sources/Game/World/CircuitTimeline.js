import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import careerData, { details as careerDetails } from '../../data/career.js'

// The long straight at the top of the circuit: x 2 to 40, the road is z -85.3 to -75.4, cones sit on the centre line (z -80.4).
// The plates are painted on the inner lane (z -77.7), clear of the cones. The cones are tall, so they must sit behind the plates
// for the default camera (the plates are on the screen-down side of them), not in front.
const LANE_Z = -77.7
const FIRST_X = 7.4
const SPACING = 7
const PLATE = { width: 6.4, height: 3.1 }
const ACCENTS = { careerHetic: '#5390ff', careerUzik: '#ff8039', careerImmersiveGarden: '#b65fff', careerOnlineTeacher: '#4fd98a' }

/**
 * The career as a lap: flat plates printed on the asphalt of the circuit's top straight, in order, left to right
 * on screen. They have no collision, so they never block the track. Built at runtime from data/career.js.
 */
export class CircuitTimeline
{
    constructor()
    {
        this.game = Game.getInstance()

        this.group = new THREE.Group()
        this.group.visible = false
        this.game.scene.add(this.group)

        const plates = [
            { kicker: 'THE CAREER LAP', title: 'Four jobs,', subtitle: 'one direction', tech: '2021 → today', accent: '#ff4d8d' }
        ]
        for(const [ key, job ] of Object.entries(careerData))
        {
            const detail = careerDetails[key]
            plates.push({
                kicker: detail?.dates ?? '',
                title: job.company,
                subtitle: job.role,
                tech: (detail?.tech ?? []).slice(0, 4).join('  ·  '),
                accent: ACCENTS[key] ?? '#b65fff'
            })
        }

        const geometry = new THREE.PlaneGeometry(PLATE.width, PLATE.height)
        plates.forEach((plate, index) =>
        {
            const material = new THREE.MeshBasicMaterial({ map: this.createTexture(plate), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
            const mesh = new THREE.Mesh(geometry, material)
            mesh.rotation.x = - Math.PI * 0.5
            mesh.rotation.z = Math.PI * 0.25 // Reads upright for the default camera
            mesh.position.set(FIRST_X + index * SPACING, 0.05, LANE_Z)
            this.group.add(mesh)
        })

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

    createTexture(plate)
    {
        const width = 1024
        const height = Math.round(width * PLATE.height / PLATE.width)
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const c = canvas.getContext('2d')

        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 8

        const roundRect = (x, y, w, h, r) =>
        {
            c.beginPath()
            c.moveTo(x + r, y)
            c.arcTo(x + w, y, x + w, y + h, r)
            c.arcTo(x + w, y + h, x, y + h, r)
            c.arcTo(x, y + h, x, y, r)
            c.arcTo(x, y, x + w, y, r)
            c.closePath()
        }
        const fit = (text, weight, size, maxWidth) =>
        {
            let s = size
            c.font = `${weight} ${s}px "Pally-Bold", "Nunito", sans-serif`
            while(c.measureText(text).width > maxWidth && s > 24)
            {
                s -= 2
                c.font = `${weight} ${s}px "Pally-Bold", "Nunito", sans-serif`
            }
        }

        const draw = () =>
        {
            c.clearRect(0, 0, width, height)
            c.fillStyle = 'rgba(29, 23, 33, 0.92)'
            roundRect(8, 8, width - 16, height - 16, 44); c.fill()
            c.strokeStyle = plate.accent
            c.lineWidth = 12
            roundRect(20, 20, width - 40, height - 40, 36); c.stroke()
            c.fillStyle = plate.accent
            c.fillRect(44, 44, 14, height - 88)

            c.textAlign = 'left'
            c.textBaseline = 'alphabetic'
            const x = 92
            const maxWidth = width - x - 60

            c.fillStyle = plate.accent
            fit(plate.kicker, 700, 54, maxWidth); c.fillText(plate.kicker, x, 120)

            c.fillStyle = '#ffffff'
            fit(plate.title, 700, 104, maxWidth); c.fillText(plate.title, x, 232)

            c.fillStyle = '#e9e2f5'
            fit(plate.subtitle, 600, 62, maxWidth); c.fillText(plate.subtitle, x, 312)

            c.fillStyle = plate.accent
            fit(plate.tech, 700, 50, maxWidth); c.fillText(plate.tech, x, 384)
            texture.needsUpdate = true
        }
        draw()
        if(document.fonts && document.fonts.load)
            document.fonts.load('700 40px "Pally-Bold"').then(draw).catch(() => {})

        return texture
    }
}
