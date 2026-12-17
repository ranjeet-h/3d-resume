import * as THREE from 'three/webgpu'
import gsap from 'gsap'
import { Game } from '../Game.js'
import { createGlyphTextGeometry } from '../utilities/glyphText.js'
import { stats } from '../../data/facts.js'

// Where the plaza is: the open pavement south-west of the achievements fountain
export const IMPACT_PLAZA = { x: 65, z: 28, radius: 11 }

const YAW = Math.PI * 0.25 // Faces the default camera (azimuth 45deg)
const ROW_DIRECTION = new THREE.Vector3(Math.SQRT1_2, 0, - Math.SQRT1_2) // Screen-left to screen-right

/**
 * Chapter 6, "Proof": the resume numbers as big 3D numerals on plinths (education and research are sign boards, see SignBoards).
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
        this.popped = false

        // Stable parking on the approach to the row (map pin and chapter list).
        this.game.respawns.items.set('impactPlaza', {
            name: 'impactPlaza',
            position: new THREE.Vector3(64.6, 4, 32.1),
            rotation: - Math.PI * 0.75,
            pinOnly: true
        })

        this.setMaterials()
        this.setStats()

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
            let sourceSize = 80
            c.font = `700 ${sourceSize}px "Pally-Bold", "Nunito", sans-serif`
            while(c.measureText(source).width > canvas.width - 48 && sourceSize > 38)
            {
                sourceSize -= 2
                c.font = `700 ${sourceSize}px "Pally-Bold", "Nunito", sans-serif`
            }
            c.fillText(source, canvas.width / 2, 112, canvas.width - 48)

            c.fillStyle = '#ffffff'
            const maxWidth = canvas.width - 48
            const wrap = (fontSize) =>
            {
                c.font = `500 ${fontSize}px "Pally-Medium", "Nunito", sans-serif`
                const lines = []
                let line = ''
                for(const word of label.split(/\s+/))
                {
                    const test = line ? `${line} ${word}` : word
                    if(c.measureText(test).width <= maxWidth)
                        line = test
                    else if(line)
                    {
                        lines.push(line)
                        line = word
                    }
                    else
                    {
                        // Keep an unusually long word inside the label instead of clipping it.
                        let part = ''
                        for(const character of word)
                        {
                            if(c.measureText(part + character).width > maxWidth && part)
                            {
                                lines.push(part)
                                part = character
                            }
                            else
                                part += character
                        }
                        line = part
                    }
                }
                if(line) lines.push(line)
                return lines
            }
            let fontSize = 50
            let lines = wrap(fontSize)
            while(fontSize > 30 && lines.length * fontSize * 1.08 > canvas.height - 160)
            {
                fontSize -= 2
                lines = wrap(fontSize)
            }
            const lineGap = fontSize * 1.08
            lines.forEach((text, i) => c.fillText(text, canvas.width / 2, 166 + i * lineGap, maxWidth))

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

    update()
    {
        // Plain materials ignore the intro reveal mask: hidden until the intro is over
        const revealed = this.game.reveal.step === 2
        this.group.visible = revealed
        if(!revealed)
            return

        // Standing near a numeral counts as having read it
        const reader = this.game.player.position
        this.monuments.forEach((monument, index) =>
        {
            if(Math.hypot(reader.x - monument.group.position.x, reader.z - monument.group.position.z) < 4)
                this.game.achievements.setProgress('numbers', index)
        })

        // Numbers pop up once, when the plaza gets close
        if(this.popped)
            return

        const player = this.game.player.position
        if(Math.hypot(player.x - IMPACT_PLAZA.x, player.z - IMPACT_PLAZA.z) < 22)
            this.popNumbers()
    }
}
