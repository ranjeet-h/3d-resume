import * as THREE from 'three/webgpu'
import { color, float, Fn, instancedArray, mix, normalWorld, positionGeometry, step, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { Inputs } from '../../Inputs/Inputs.js'
import { InteractivePoints } from '../../InteractivePoints.js'
import { Area } from './Area.js'
import gsap from 'gsap'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'
import glyphData from '../../../data/letterGlyphs.json'

const NAME = 'RANJEET'

export class LandingArea extends Area
{
    constructor(model)
    {
        super(model)

        this.localTime = uniform(0)

        this.setLetters()
        this.setKiosk()
        this.setControls()
        this.setBonfire()
        this.setAchievement()
    }

    // Builds a 3D letter from the A–Z outlines in data/letterGlyphs.json (Nunito Black, OFL)
    createLetterGeometry(char, referenceGeometry)
    {
        const toShapePath = (commands) =>
        {
            const path = new THREE.ShapePath()
            for(const [ type, ...v ] of commands)
            {
                if(type === 'M') path.moveTo(v[0], v[1])
                else if(type === 'L') path.lineTo(v[0], v[1])
                else if(type === 'Q') path.quadraticCurveTo(v[0], v[1], v[2], v[3])
                else if(type === 'C') path.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5])
            }
            return path
        }

        // Scale so that capital letters are as tall as the original letters (1.44 units)
        let capHeight = 0
        for(const [ type, ...v ] of glyphData.glyphs.H.commands)
        {
            for(let i = 1; i < v.length; i += 2)
                capHeight = Math.max(capHeight, v[i])
        }
        const scale = 1.44 / capHeight
        const depth = 0.44

        const shapes = toShapePath(glyphData.glyphs[char].commands).toShapes()
        const geometry = new THREE.ExtrudeGeometry(shapes, { depth: depth / scale, bevelEnabled: false, curveSegments: 6 })
        geometry.scale(scale, scale, scale)

        // Center the letter on its origin, like the original letters
        geometry.computeBoundingBox()
        const center = geometry.boundingBox.getCenter(new THREE.Vector3())
        geometry.translate(- center.x, - center.y, - center.z)

        // Same palette color as the original letter (uv points at a flat color in the palette texture)
        const uv = geometry.attributes.uv
        const u = referenceGeometry.attributes.uv.getX(0)
        const v = referenceGeometry.attributes.uv.getY(0)
        for(let i = 0; i < uv.count; i++)
            uv.setXY(i, u, v)

        return geometry
    }

    setLetters()
    {
        // Letters are sorted left to right (the original word was made of 10 letters)
        const references = [ ...this.references.items.get('letters') ].sort((a, b) => a.position.x - b.position.x)
        const start = Math.floor((references.length - NAME.length) / 2)
        const used = []

        // Baked slot positions: the word is centered on the middle of the first and last slot, along the same direction
        const first = references[0].position
        const last = references[references.length - 1].position
        const direction = new THREE.Vector3().subVectors(last, first).setY(0).normalize()
        const middle = new THREE.Vector3().addVectors(first, last).multiplyScalar(0.5)

        for(let i = 0; i < references.length; i++)
        {
            const reference = references[i]
            const physical = reference.userData.object.physical
            const char = NAME[i - start]

            // Not needed for the name: hide and disable
            if(!char)
            {
                reference.visible = false
                physical.body.setEnabled(false)
                continue
            }

            reference.geometry = this.createLetterGeometry(char, reference.geometry)
            reference.geometry.computeBoundingBox()
            used.push({ reference, physical, width: reference.geometry.boundingBox.max.x - reference.geometry.boundingBox.min.x })
            physical.colliders[0].setActiveEvents(this.game.RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
            physical.colliders[0].setContactForceEventThreshold(5)
            physical.onCollision = (force, position) =>
            {
                this.game.audio.groups.get('hitBrick').playRandomNext(force, position)
            }
        }

        // Even spacing between letters, whatever their width
        const gap = 0.14
        const total = used.reduce((sum, item) => sum + item.width, 0) + gap * (used.length - 1)
        let cursor = - total / 2
        for(const item of used)
        {
            const position = middle.clone().addScaledVector(direction, cursor + item.width / 2)
            position.y = item.reference.position.y
            item.reference.position.copy(position)
            item.physical.initialState.position.x = position.x
            item.physical.initialState.position.y = position.y
            item.physical.initialState.position.z = position.z
            item.physical.body.setTranslation(position, true)

            // The collider was sized for the original letter: fit it to this one
            item.physical.colliders[0].setHalfExtents({ x: item.width / 2, y: 0.72, z: 0.22 })
            cursor += item.width + gap
        }
    }

    setKiosk()
    {
        // Interactive point
        const interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('kioskInteractivePoint')[0].position,
            'Map',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.inputs.interactiveButtons.clearItems()
                this.game.modals.open('map')
                // interactivePoint.hide()
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )

        // this.game.map.items.get('map').events.on('close', () =>
        // {
        //     interactivePoint.show()
        // })
    }

    setControls()
    {
        // Interactive point
        const interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('controlsInteractivePoint')[0].position,
            'Controls',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.inputs.interactiveButtons.clearItems()
                this.game.menu.open('controls')
                interactivePoint.hide()
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )

        // Menu instance
        const menuInstance = this.game.menu.items.get('controls')

        menuInstance.events.on('close', () =>
        {
            interactivePoint.show()
        })

        menuInstance.events.on('open', () =>
        {
            if(this.game.inputs.mode === Inputs.MODE_GAMEPAD)
                menuInstance.tabs.goTo('gamepad')
            else if(this.game.inputs.mode === Inputs.MODE_MOUSEKEYBOARD)
                menuInstance.tabs.goTo('mouse-keyboard')
            else if(this.game.inputs.mode === Inputs.MODE_TOUCH)
                menuInstance.tabs.goTo('touch')
        })
    }

    setBonfire()
    {
        const position = this.references.items.get('bonfireHashes')[0].position

        // Particles
        let particles = null
        {
            const emissiveMaterial = this.game.materials.getFromName('emissiveOrangeRadialGradient')
    
            const count = 30
            const elevation = uniform(5)
            const positions = new Float32Array(count * 3)
            const scales = new Float32Array(count)
    
    
            for(let i = 0; i < count; i++)
            {
                const i3 = i * 3
    
                const angle = Math.PI * 2 * Math.random()
                const radius = Math.pow(Math.random(), 1.5) * 1
                positions[i3 + 0] = Math.cos(angle) * radius
                positions[i3 + 1] = Math.random()
                positions[i3 + 2] = Math.sin(angle) * radius
    
                scales[i] = 0.02 + Math.random() * 0.06
            }
            
            const positionAttribute = instancedArray(positions, 'vec3').toAttribute()
            const scaleAttribute = instancedArray(scales, 'float').toAttribute()
    
            const material = new THREE.SpriteNodeMaterial()
            material.outputNode = emissiveMaterial.outputNode
    
            const progress = float(0).toVar()
    
            material.positionNode = Fn(() =>
            {
                const newPosition = positionAttribute.toVar()
                progress.assign(newPosition.y.add(this.localTime.mul(newPosition.y)).fract())
    
                newPosition.y.assign(progress.mul(elevation))
                newPosition.xz.addAssign(this.game.wind.direction.mul(progress))
    
                const progressHide = step(0.8, progress).mul(100)
                newPosition.y.addAssign(progressHide)
                
                return newPosition
            })()
            material.scaleNode = Fn(() =>
            {
                const progressScale = progress.remapClamp(0.5, 1, 1, 0)
                return scaleAttribute.mul(progressScale)
            })()
    
            const geometry = new THREE.CircleGeometry(0.5, 8)
    
            particles = new THREE.Mesh(geometry, material)
            particles.visible = false
            particles.position.copy(position)
            particles.count = count
            this.game.scene.add(particles)
        }

        // Hashes
        {
            const alphaNode = Fn(() =>
            {
                const baseUv = uv(1)
                const distanceToCenter = baseUv.sub(0.5).length()
    
                const voronoi = texture(
                    this.game.noises.voronoi,
                    baseUv
                ).g
    
                voronoi.subAssign(distanceToCenter.remap(0, 0.5, 0.3, 0))
    
                return voronoi
            })()
    
            const material = new MeshDefaultMaterial({
                colorNode: color(0x6F6A87),
                alphaNode: alphaNode,
                hasWater: false,
                hasLightBounce: false
            })
    
            const mesh = this.references.items.get('bonfireHashes')[0]
            mesh.material = material
        }

        // Burn
        const burn = this.references.items.get('bonfireBurn')[0]
        burn.visible = false

        // Interactive point
        this.game.interactivePoints.create(
            this.references.items.get('bonfireInteractivePoint')[0].position,
            'Res(e)t',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.reset()

                gsap.delayedCall(2, () =>
                {
                    // Bonfire
                    particles.visible = true
                    burn.visible = true
                    this.game.ticker.wait(2, () =>
                    {
                        particles.geometry.boundingSphere.center.y = 2
                        particles.geometry.boundingSphere.radius = 2
                    })

                    // Sound
                    this.game.audio.groups.get('campfire').items[0].positions.push(position)
                })
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'landing')
        })
        this.events.on('boundingOut', () =>
        {
            this.game.achievements.setProgress('landingLeave', 1)
        })
    }

    update()
    {
        this.localTime.value += this.game.ticker.deltaScaled * 0.1
    }
}