import * as THREE from 'three/webgpu'
import gsap from 'gsap'
import { Game } from '../Game.js'
import { InfoBoard } from '../InfoBoard.js'
import { createGlyphTextGeometry } from '../utilities/glyphText.js'
import { stats, education, publication } from '../../data/facts.js'

// Where the plaza is: the open pavement south-west of the achievements fountain
export const IMPACT_PLAZA = { x: 65, z: 28, radius: 11 }

const YAW = Math.PI * 0.25 // Faces the default camera (azimuth 45deg)
const ROW_DIRECTION = new THREE.Vector3(Math.SQRT1_2, 0, - Math.SQRT1_2) // Screen-left to screen-right

/**
 * Chapter 6, "Proof": the resume numbers, education and publication as 3D objects.
 * Everything is built at runtime (extruded text, boxes, canvas labels), nothing is baked in areas.glb.
 */
export class ImpactPlaza
{
    constructor()
    {
        this.game = Game.getInstance()

        this.group = new THREE.Group()
        this.game.scene.add(this.group)

        this.monuments = []
        this.proximity = { items: [], active: null }
        this.popped = false

        this.setMaterials()
        this.setStats()
        this.setEducation()
        this.setPublication()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 12)
    }

    setMaterials()
    {
        this.materials = {
            stone: new THREE.MeshLambertNodeMaterial({ color: '#efe3d2' }),
            stoneDark: new THREE.MeshLambertNodeMaterial({ color: '#c9b9a4' }),
            navy: new THREE.MeshLambertNodeMaterial({ color: '#2a1f45' }),
            gold: new THREE.MeshLambertNodeMaterial({ color: '#f2b632' }),
            paper: new THREE.MeshLambertNodeMaterial({ color: '#fff7e8' }),
            cover: new THREE.MeshLambertNodeMaterial({ color: '#7a2bd6' }),
            accents: new Map()
        }
    }

    accentMaterial(hex)
    {
        if(!this.materials.accents.has(hex))
            this.materials.accents.set(hex, new THREE.MeshLambertNodeMaterial({ color: hex }))

        return this.materials.accents.get(hex)
    }

    mesh(geometry, material, parent, x = 0, y = 0, z = 0)
    {
        const mesh = new THREE.Mesh(geometry, material)
        mesh.position.set(x, y, z)
        mesh.castShadow = true
        mesh.receiveShadow = true
        parent.add(mesh)
        return mesh
    }

    // A fixed collider so the car can't drive through the props
    addCollider(position, halfExtents, yOffset)
    {
        this.game.objects.add(
            null,
            {
                type: 'fixed',
                friction: 0.25,
                restitution: 0,
                position: { x: position.x, y: 0, z: position.z },
                rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), YAW),
                colliders: [
                    { shape: 'cuboid', parameters: halfExtents, position: { x: 0, y: yOffset, z: 0 }, category: 'object' }
                ]
            }
        )
    }

    // A flat canvas label (always visible, no fade)
    createLabel(source, label, accent, width = 2.8, height = 1.15)
    {
        const pxPerUnit = 280
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(width * pxPerUnit)
        canvas.height = Math.round(height * pxPerUnit)
        const context = canvas.getContext('2d')

        const draw = () =>
        {
            const c = context
            c.clearRect(0, 0, canvas.width, canvas.height)
            c.fillStyle = '#1d1721'
            c.fillRect(0, 0, canvas.width, canvas.height)
            c.fillStyle = accent
            c.fillRect(0, 0, canvas.width, 14)

            c.textAlign = 'center'
            c.textBaseline = 'alphabetic'
            c.fillStyle = accent
            c.font = '700 80px "Pally-Bold", "Nunito", sans-serif'
            c.fillText(source, canvas.width / 2, 112)

            c.fillStyle = '#ffffff'
            c.font = '500 50px "Pally-Medium", "Nunito", sans-serif'
            const words = label.split(' ')
            const lines = []
            let line = ''
            for(const word of words)
            {
                const test = line ? `${line} ${word}` : word
                if(c.measureText(test).width > canvas.width - 50 && line)
                {
                    lines.push(line)
                    line = word
                }
                else
                    line = test
            }
            lines.push(line)
            lines.forEach((text, i) => c.fillText(text, canvas.width / 2, 186 + i * 56))

            texture.needsUpdate = true
        }

        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.generateMipmaps = false
        texture.minFilter = THREE.LinearFilter
        draw()
        if(document.fonts && document.fonts.load)
            Promise.all([ document.fonts.load('700 40px "Pally-Bold"'), document.fonts.load('500 40px "Pally-Medium"') ]).then(draw).catch(() => {})

        const material = new THREE.MeshBasicNodeMaterial({ map: texture, toneMapped: false })
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
        mesh.castShadow = false
        mesh.receiveShadow = false
        return mesh
    }

    // ---------- Big numbers ----------

    setStats()
    {
        const center = new THREE.Vector3(IMPACT_PLAZA.x, 0, IMPACT_PLAZA.z)
        const spacing = 3.2

        stats.forEach((stat, index) =>
        {
            const offset = (index - (stats.length - 1) / 2) * spacing
            const position = center.clone().addScaledVector(ROW_DIRECTION, offset)

            const monument = new THREE.Group()
            monument.position.copy(position)
            monument.rotation.y = YAW
            this.group.add(monument)

            // Plinth
            const plinthHeight = 1.2
            this.mesh(new THREE.BoxGeometry(2.9, plinthHeight, 1.5), this.materials.stone, monument, 0, plinthHeight / 2, 0)
            this.mesh(new THREE.BoxGeometry(3.1, 0.14, 1.7), this.materials.stoneDark, monument, 0, 0.07, 0)

            // Label on the front face
            const label = this.createLabel(stat.source, stat.label, stat.accent, 2.7, 1.1)
            label.position.set(0, plinthHeight / 2, 0.76)
            monument.add(label)

            // Number (a separate group so it can pop up)
            const number = new THREE.Group()
            number.position.y = plinthHeight
            monument.add(number)
            const numberMesh = this.mesh(
                createGlyphTextGeometry(stat.value, { height: 1.55, depth: 0.5, gap: 0.07 }),
                this.accentMaterial(stat.accent),
                number
            )

            // Fit very wide values (like 5.5 or 19M) inside the plinth
            numberMesh.geometry.computeBoundingBox()
            const width = numberMesh.geometry.boundingBox.max.x - numberMesh.geometry.boundingBox.min.x
            if(width > 2.5)
                number.scale.setScalar(2.5 / width)

            number.userData.baseScale = number.scale.x
            number.scale.setScalar(0.001)

            this.addCollider(position, [ 1.55, 1.5, 0.85 ], 1.5)
            this.monuments.push({ group: monument, number, stat })
        })
    }

    popNumbers()
    {
        this.popped = true
        this.monuments.forEach((monument, index) =>
        {
            const target = monument.number.userData.baseScale
            gsap.to(monument.number.scale, {
                x: target, y: target, z: target,
                duration: 0.9,
                delay: index * 0.18,
                ease: 'back.out(2.2)'
            })
        })
    }

    // ---------- Education ----------

    setEducation()
    {
        const position = new THREE.Vector3(73, 0, 19.2)
        const group = new THREE.Group()
        group.position.copy(position)
        group.rotation.y = YAW
        this.group.add(group)

        // Post and stacked books
        this.mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.3, 12), this.materials.stoneDark, group, 0, 1.15, 0)
        this.mesh(new THREE.BoxGeometry(1.5, 0.22, 1.0), this.accentMaterial('#2f9bff'), group, 0, 0.11, 0)
        this.mesh(new THREE.BoxGeometry(1.3, 0.2, 0.9), this.accentMaterial('#ff8039'), group, 0.05, 0.32, 0.02).rotation.y = 0.12
        this.mesh(new THREE.BoxGeometry(1.1, 0.18, 0.8), this.accentMaterial('#1fb87a'), group, -0.04, 0.51, -0.02).rotation.y = -0.1

        // Mortarboard
        const cap = new THREE.Group()
        cap.position.y = 2.55
        group.add(cap)
        this.mesh(new THREE.BoxGeometry(0.75, 0.38, 0.75), this.materials.navy, cap, 0, -0.1, 0)
        const board = this.mesh(new THREE.BoxGeometry(1.9, 0.1, 1.9), this.materials.navy, cap, 0, 0.14, 0)
        board.rotation.y = Math.PI * 0.25
        this.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), this.materials.gold, cap, 0, 0.23, 0)
        const tassel = this.mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8), this.materials.gold, cap, 0.93, -0.22, 0.0)
        tassel.rotation.y = 0
        this.mesh(new THREE.SphereGeometry(0.09, 10, 8), this.materials.gold, cap, 0.93, -0.64, 0)
        this.education = { cap }

        this.addCollider(position, [ 0.8, 1.4, 0.55 ], 1.4)

        this.addProximityBoard(position, education, '#2f9bff', { width: 5.4, height: 3.3 })
    }

    // ---------- Publication ----------

    setPublication()
    {
        const position = new THREE.Vector3(66, 0, 18.6)
        const group = new THREE.Group()
        group.position.copy(position)
        group.rotation.y = YAW
        this.group.add(group)

        // Pedestal
        this.mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.25, 20), this.materials.stoneDark, group, 0, 0.125, 0)
        this.mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.8, 20), this.materials.stone, group, 0, 0.65, 0)
        this.mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 20), this.materials.stoneDark, group, 0, 1.1, 0)

        // Open book
        const book = new THREE.Group()
        book.position.y = 1.5
        group.add(book)
        this.mesh(new THREE.BoxGeometry(0.1, 0.12, 0.95), this.materials.cover, book, 0, -0.02, 0)
        const left = this.mesh(new THREE.BoxGeometry(0.75, 0.07, 0.95), this.materials.paper, book, -0.38, 0.0, 0)
        left.rotation.z = 0.16
        const right = this.mesh(new THREE.BoxGeometry(0.75, 0.07, 0.95), this.materials.paper, book, 0.38, 0.0, 0)
        right.rotation.z = -0.16
        this.publication = { book }

        this.addCollider(position, [ 1.0, 0.65, 1.0 ], 0.65)

        this.addProximityBoard(position, publication, '#8a3ff0', { width: 5.6, height: 3.3 })
    }

    // ---------- Proximity boards ----------

    addProximityBoard(position, content, accent, size)
    {
        // The board is placed when it appears, screen-left of the car for the default camera (towards -x and +z).
        // The camera is centered on the car, so this keeps it on screen and out of the car's way, and low
        // enough to stay in the sharp band of the tilt-shift blur.
        const board = new InfoBoard({ ...size, ...content, accent })

        this.proximity.items.push({ position, board, radius: 6.2 })
    }

    update()
    {
        const player = this.game.player.position
        const distance = Math.hypot(player.x - IMPACT_PLAZA.x - 3, player.z - IMPACT_PLAZA.z + 5)
        const near = distance < 26

        // Numbers pop up once, when the plaza gets close
        if(!this.popped && Math.hypot(player.x - IMPACT_PLAZA.x, player.z - IMPACT_PLAZA.z) < 22)
            this.popNumbers()

        // Closest proximity board
        let closest = null
        let closestDistance = Infinity
        if(near)
        {
            for(const item of this.proximity.items)
            {
                const d = Math.hypot(player.x - item.position.x, player.z - item.position.z)
                if(d < item.radius && d < closestDistance)
                {
                    closest = item
                    closestDistance = d
                }
            }
        }

        if(closest !== this.proximity.active)
        {
            if(this.proximity.active)
                this.proximity.active.board.hide()
            if(closest)
            {
                closest.board.mesh.position.set(player.x - 4.1, 2.3, player.z + 4.1)
                closest.board.show()
            }
            this.proximity.active = closest
        }

        // Small idle motion (only when the plaza is in range)
        if(near)
        {
            const time = this.game.ticker.elapsedScaled
            this.publication.book.position.y = 1.5 + Math.sin(time * 1.6) * 0.06
            this.publication.book.rotation.y = Math.sin(time * 0.7) * 0.25
            this.education.cap.rotation.y = Math.sin(time * 0.9) * 0.12
        }
    }
}
