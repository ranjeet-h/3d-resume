import * as THREE from 'three/webgpu'
import { color, vec4 } from 'three/tsl'
import { Game } from '../Game.js'
import chaptersData from '../../data/chapters.js'
import routeData from '../../data/route.js'

const TRAIL_SPACING = 3.4 // Distance (m) between two ground arrows
const TRAIL_MARGIN = 5 // No arrows this close to a chapter stop
const START_SIGN = { x: 43.6, z: 36.2 } // On the pavement right of the spawn point, clear of the letters

/**
 * Soft guidance through the 7 chapters (nothing is locked):
 * - glowing arrows on the ground along the route to the chapter that is next
 * - a "Start here" sign at the landing
 * Built at runtime from data/route.js (generated from the map by scripts/generate-route.mjs) and data/chapters.js.
 * Everything uses plain materials, so it only appears once the intro reveal has finished.
 */
export class ChapterGuide
{
    constructor()
    {
        this.game = Game.getInstance()

        this.group = new THREE.Group()
        this.group.visible = false
        this.game.scene.add(this.group)

        this.legs = routeData.map(leg => this.createLeg(leg))

        this.setMaterials()
        this.setTrail()
        this.setStartSign()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 13)
    }

    // ---------- Route helpers ----------

    // Resample a polyline: returns { length, at(distance) => { x, z, dx, dz } }
    createLeg(leg)
    {
        const points = leg.points
        const lengths = [ 0 ]
        for(let i = 1; i < points.length; i++)
            lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))

        const length = lengths[lengths.length - 1]

        const at = (distance) =>
        {
            const d = Math.min(Math.max(distance, 0), length)
            let i = 1
            while(i < points.length - 1 && lengths[i] < d)
                i++

            const [ ax, az ] = points[i - 1]
            const [ bx, bz ] = points[i]
            const segment = lengths[i] - lengths[i - 1] || 1
            const t = (d - lengths[i - 1]) / segment
            const dx = (bx - ax) / segment
            const dz = (bz - az) / segment
            return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx, dz }
        }

        return { ...leg, length, at }
    }

    setMaterials()
    {
        const accent = color('#8a3ff0')

        this.trailMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
        this.trailMaterial.outputNode = vec4(accent.mul(1.5), 0.92)

        this.materials = {
            post: new THREE.MeshLambertNodeMaterial({ color: '#4b2a86' }),
            stripe: new THREE.MeshLambertNodeMaterial({ color: '#ffd35a' }),
            beam: new THREE.MeshLambertNodeMaterial({ color: '#2a1f45' }),
            wood: new THREE.MeshLambertNodeMaterial({ color: '#d99a55' }),
            woodDark: new THREE.MeshLambertNodeMaterial({ color: '#8f5a2c' }),
        }
    }

    // ---------- Ground arrows ----------

    setTrail()
    {
        // Double chevron lying on the ground, pointing to local -Z
        const shape = new THREE.Shape()
        shape.moveTo(0, 0.95)
        shape.lineTo(0.62, 0.3)
        shape.lineTo(0.42, 0.1)
        shape.lineTo(0, 0.52)
        shape.lineTo(-0.42, 0.1)
        shape.lineTo(-0.62, 0.3)
        shape.closePath()
        const second = new THREE.Shape()
        second.moveTo(0, 0.4)
        second.lineTo(0.62, -0.25)
        second.lineTo(0.42, -0.45)
        second.lineTo(0, -0.03)
        second.lineTo(-0.42, -0.45)
        second.lineTo(-0.62, -0.25)
        second.closePath()
        const geometry = new THREE.ShapeGeometry([ shape, second ]).rotateX(-Math.PI * 0.5)

        this.trail = []
        const dummy = new THREE.Object3D()

        for(const leg of this.legs)
        {
            const spots = []
            for(let d = TRAIL_MARGIN; d < leg.length - TRAIL_MARGIN; d += TRAIL_SPACING)
                spots.push(leg.at(d))

            const mesh = new THREE.InstancedMesh(geometry, this.trailMaterial, Math.max(spots.length, 1))
            mesh.frustumCulled = false
            mesh.visible = false
            mesh.renderOrder = 2

            spots.forEach((spot, i) =>
            {
                dummy.position.set(spot.x, 0.07, spot.z)
                dummy.rotation.set(0, Math.atan2(-spot.dx, -spot.dz), 0)
                dummy.scale.setScalar(1)
                dummy.updateMatrix()
                mesh.setMatrixAt(i, dummy.matrix)
            })
            mesh.count = spots.length

            this.group.add(mesh)
            this.trail.push({ mesh, spots, dummy })
        }
    }

    updateTrail(time)
    {
        const current = this.game.chapters.current
        const index = current ? this.game.chapters.items.indexOf(current) : -1

        this.trail.forEach((leg, i) =>
        {
            // Only the leg that leads to the chapter that is next
            const active = index > 0 && i === index - 1
            leg.mesh.visible = active
            if(!active)
                return

            // A wave of light runs along the arrows
            const dummy = leg.dummy
            leg.spots.forEach((spot, k) =>
            {
                const wave = Math.max(0, Math.sin(time * 3.2 - k * 0.55))
                const scale = 0.7 + wave * 0.5
                dummy.position.set(spot.x, 0.07, spot.z)
                dummy.rotation.set(0, Math.atan2(-spot.dx, -spot.dz), 0)
                dummy.scale.setScalar(scale)
                dummy.updateMatrix()
                leg.mesh.setMatrixAt(k, dummy.matrix)
            })
            leg.mesh.instanceMatrix.needsUpdate = true
        })
    }

    // ---------- Start sign ----------

    setStartSign()
    {
        const leg = this.legs[0]
        const spot = leg.at(5)
        const x = START_SIGN.x
        const z = START_SIGN.z

        const group = new THREE.Group()
        group.position.set(x, 0, z)
        group.rotation.y = Math.PI * 0.25 // Faces the default camera

        const addBox = (width, height, depth, material, px, py, pz) =>
        {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
            mesh.position.set(px, py, pz)
            mesh.castShadow = true
            mesh.receiveShadow = true
            group.add(mesh)
            return mesh
        }

        addBox(0.28, 2.2, 0.28, this.materials.woodDark, 0, 1.1, 0)

        // Plank with text and an arrow that points along the route
        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 240
        const c = canvas.getContext('2d')
        c.fillStyle = '#ffd35a'
        c.fillRect(0, 0, 640, 240)
        c.fillStyle = '#8f5a2c'
        c.fillRect(0, 0, 640, 12)
        c.fillRect(0, 228, 640, 12)
        c.fillStyle = '#2a1f45'
        c.textAlign = 'left'
        c.textBaseline = 'alphabetic'
        c.font = '700 96px "Pally-Bold", "Nunito", sans-serif'
        c.fillText('START', 36, 112)
        c.fillText('HERE', 36, 206)
        c.fillStyle = '#6a2fd0'
        c.font = '700 54px "Pally-Bold", "Nunito", sans-serif'
        c.fillText('7 chapters', 360, 112)
        c.font = '500 44px "Pally-Medium", "Nunito", sans-serif'
        c.fillText('follow the arrows', 360, 170)
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4

        const material = new THREE.MeshBasicNodeMaterial({ map: texture, toneMapped: false })
        const plank = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.975), material)
        plank.position.set(0, 2.0, 0.17)
        group.add(plank)
        addBox(2.7, 1.05, 0.16, this.materials.wood, 0, 2.0, 0)

        // Arrow: a flat cone on the ground pointing along the route
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 3).rotateX(Math.PI * 0.5), this.trailMaterial)
        arrow.position.set(0, 0.1, 0)
        arrow.rotation.y = Math.atan2(-spot.dx, -spot.dz) - group.rotation.y + Math.PI
        arrow.scale.set(1, 0.2, 1)
        group.add(arrow)

        this.group.add(group)
        this.startSign = group
    }

    // ---------- Tick ----------

    update()
    {
        const ready = this.game.reveal.step === 2 && !!this.game.chapters
        this.group.visible = ready
        if(!ready)
            return

        this.updateTrail(this.game.ticker.elapsedScaled)
    }
}
