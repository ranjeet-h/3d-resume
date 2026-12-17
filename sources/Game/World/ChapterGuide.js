import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import chaptersData from '../../data/chapters.js'
import routeData from '../../data/route.js'

const TRAIL_SPACING = 3.4 // Distance (m) between two ground arrows
const TRAIL_MARGIN = 5 // No arrows this close to a chapter stop
const START_SIGN = { x: 42.6, z: 34.8 } // Open pavement above the start pad, clear of the About board and the name letters
const LANDING = { x: 39.55, z: 37.8, heading: 0.34 }
const PROJECT_PADS = [ 29.4, 31.45, 33.5, 35.55, 37.6 ].map(x => ({ x, z: 16 }))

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

        this.legs = routeData.map((leg, index) => this.createLeg(index === 0 ? {
            ...leg,
            // Start the visual cue on the actual landing and follow the clear +X/-Z departure lane.
            points: [ [ LANDING.x, LANDING.z ], [ 42.5, 36.8 ], [ 46.2, 34.7 ], ...leg.points.slice(3) ]
        } : leg))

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
        const groundMaterial = (hex, opacity = 1) => new THREE.MeshBasicMaterial({
            color: hex, transparent: opacity < 1, opacity, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide, toneMapped: false
        })
        this.trailInk = groundMaterial('#211d24', 0.96)
        this.trailCream = groundMaterial('#fff0d6')
        this.trailAccent = groundMaterial('#ffb84a')

        this.materials = {
            post: new THREE.MeshLambertNodeMaterial({ color: '#252129' }),
            stripe: new THREE.MeshLambertNodeMaterial({ color: '#ffb84a' }),
            beam: new THREE.MeshLambertNodeMaterial({ color: '#211d24' }),
            wood: new THREE.MeshLambertNodeMaterial({ color: '#e7d7bb' }),
            woodDark: new THREE.MeshLambertNodeMaterial({ color: '#252129' }),
        }
    }

    // ---------- Ground arrows ----------

    setTrail()
    {
        // High contrast rally arrows lie flat on the ground, pointing to local -Z.
        const makeArrow = (scale = 1) =>
        {
            const shape = new THREE.Shape()
            shape.moveTo(0, 0.98 * scale)
            shape.lineTo(0.74 * scale, 0.12 * scale)
            shape.lineTo(0.34 * scale, 0.12 * scale)
            shape.lineTo(0.34 * scale, -0.52 * scale)
            shape.lineTo(-0.34 * scale, -0.52 * scale)
            shape.lineTo(-0.34 * scale, 0.12 * scale)
            shape.lineTo(-0.74 * scale, 0.12 * scale)
            shape.closePath()
            return new THREE.ShapeGeometry(shape).rotateX(-Math.PI * 0.5)
        }
        const outerGeometry = makeArrow()
        const innerGeometry = makeArrow(0.57)

        this.trail = []
        const dummy = new THREE.Object3D()

        for(const leg of this.legs)
        {
            const spots = []
            for(let d = TRAIL_MARGIN; d < leg.length - TRAIL_MARGIN; d += TRAIL_SPACING)
            {
                const spot = leg.at(d)
                if(PROJECT_PADS.some(pad => Math.hypot(pad.x - spot.x, pad.z - spot.z) < 1.7))
                    continue
                spots.push(spot)
            }

            const mesh = new THREE.InstancedMesh(outerGeometry, this.trailCream, Math.max(spots.length, 1))
            const inlay = new THREE.InstancedMesh(innerGeometry, this.trailAccent, Math.max(spots.length, 1))
            mesh.frustumCulled = false
            mesh.visible = false
            mesh.renderOrder = 3
            inlay.frustumCulled = false
            inlay.visible = false
            inlay.renderOrder = 4

            spots.forEach((spot, i) =>
            {
                dummy.position.set(spot.x, 0.07, spot.z)
                dummy.rotation.set(0, Math.atan2(-spot.dx, -spot.dz), 0)
                dummy.scale.setScalar(1)
                dummy.updateMatrix()
                mesh.setMatrixAt(i, dummy.matrix)
                dummy.position.y = 0.085
                dummy.updateMatrix()
                inlay.setMatrixAt(i, dummy.matrix)
                dummy.position.y = 0.07
            })
            mesh.count = spots.length
            inlay.count = spots.length

            this.group.add(mesh)
            this.group.add(inlay)
            this.trail.push({ mesh, inlay, spots, dummy })
        }
        this.setLaunchPad()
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
            leg.inlay.visible = active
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
                dummy.position.y = 0.085
                dummy.updateMatrix()
                leg.inlay.setMatrixAt(k, dummy.matrix)
                dummy.position.y = 0.07
            })
            leg.mesh.instanceMatrix.needsUpdate = true
            leg.inlay.instanceMatrix.needsUpdate = true
        })
    }

    setLaunchPad()
    {
        const pad = new THREE.Group()
        pad.position.set(LANDING.x, 0.035, LANDING.z)
        // Match the spawn's local +X forward axis to a ground lane pointing toward the clear road.
        pad.rotation.y = Math.atan2(-Math.cos(LANDING.heading), Math.sin(LANDING.heading))

        // One transparent texture keeps every pad mark on a single plane, avoiding sorting seams.
        const canvas = document.createElement('canvas')
        canvas.width = 512
        canvas.height = 960
        const c = canvas.getContext('2d')
        c.clearRect(0, 0, canvas.width, canvas.height)
        c.strokeStyle = '#211d24'
        c.lineWidth = 42
        c.strokeRect(48, 238, 416, 430)
        c.strokeStyle = '#fff0d6'
        c.lineWidth = 14
        c.strokeRect(48, 238, 416, 430)
        c.fillStyle = '#ffb84a'
        c.fillRect(68, 650, 376, 14)

        const cell = 47
        for(let row = 0; row < 2; row++)
            for(let column = 0; column < 8; column++)
                if((row + column) % 2 === 0)
                {
                    c.fillStyle = '#fff0d6'
                    c.fillRect(68 + column * cell, 594 + row * 27, cell, 27)
                }

        c.fillStyle = '#fff0d6'
        c.fillRect(126, 72, 12, 182)
        c.fillRect(374, 72, 12, 182)
        c.fillStyle = '#ffb84a'
        for(let y = 74; y < 254; y += 50)
            c.fillRect(250, y, 12, 25)

        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        const material = new THREE.MeshBasicMaterial({
            map: texture, transparent: true, depthWrite: false, toneMapped: false,
            polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide
        })
        const marking = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 7.7), material)
        marking.rotation.x = -Math.PI * 0.5
        marking.position.set(0, 0.055, -2.35)
        marking.renderOrder = 2
        pad.add(marking)

        this.group.add(pad)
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
        canvas.width = 900
        canvas.height = 300
        const c = canvas.getContext('2d')
        c.fillStyle = '#211d24'
        c.fillRect(0, 0, 900, 300)
        c.strokeStyle = '#fff0d6'
        c.lineWidth = 12
        c.strokeRect(9, 9, 882, 282)
        c.fillStyle = '#ffb84a'
        c.fillRect(24, 24, 18, 252)
        c.beginPath()
        c.arc(112, 150, 58, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = '#211d24'
        c.font = '700 56px "Pally-Bold", "Nunito", sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText('01', 112, 151)
        c.textAlign = 'left'
        c.fillStyle = '#fff0d6'
        c.font = '700 78px "Pally-Bold", "Nunito", sans-serif'
        c.fillText('START HERE', 202, 126)
        c.fillStyle = '#ffb84a'
        c.font = '700 34px "Nunito", sans-serif'
        c.fillText('FOLLOW THE RALLY LINE', 208, 216)
        c.fillStyle = '#fff0d6'
        c.beginPath()
        c.moveTo(824, 92)
        c.lineTo(858, 150)
        c.lineTo(824, 208)
        c.lineTo(824, 176)
        c.lineTo(780, 176)
        c.lineTo(780, 124)
        c.lineTo(824, 124)
        c.closePath()
        c.fill()
        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4

        const material = new THREE.MeshBasicNodeMaterial({ map: texture, toneMapped: false })
        const plank = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.22), material)
        plank.position.set(0, 2.0, 0.17)
        group.add(plank)
        addBox(3.22, 1.32, 0.16, this.materials.beam, 0, 2.0, 0)

        // Arrow: a flat cone on the ground pointing along the route
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 3).rotateX(Math.PI * 0.5), this.trailAccent)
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
