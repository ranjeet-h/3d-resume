import * as THREE from 'three/webgpu'
import { Game } from '../../Game.js'
import { color, float, Fn, luminance, max, mix, positionGeometry, step, texture, uniform, uv, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { clamp } from 'three/src/math/MathUtils.js'
import { Area } from './Area.js'
import careerData, { presentYear, details as careerDetails } from '../../../data/career.js'
import { InfoBoard } from '../../InfoBoard.js'

export class CareerArea extends Area
{
    constructor(references)
    {
        super(references)

        // Debug
        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: '💼 Career',
                expanded: false,
            })
        }

        this.setSounds()
        this.setLines()
        this.setYears()
        this.setBoards()
        this.setExtras()
        this.setAchievement()
    }

    setSounds()
    {
        this.sounds = {}
        this.sounds.stoneOut = this.game.audio.register({
            path: 'sounds/stoneSlides/stoneSlideOut.mp3',
            autoplay: false,
            loop: false,
            volume: 0.3,
            antiSpam: 0.1,
            positions: new THREE.Vector3(),
            distanceFade: 14,
            onPlay: (item, line) =>
            {
                item.positions[0].copy(line.origin)
                item.rate = 1.2 + line.index * 0.1
            }
        })
        this.sounds.stoneIn = this.game.audio.register({
            path: 'sounds/stoneSlides/stoneSlideIn.mp3',
            autoplay: false,
            loop: false,
            volume: 0.2,
            rate: 0.8,
            antiSpam: 0.1,
            positions: new THREE.Vector3(),
            distanceFade: 14,
            onPlay: (item, line) =>
            {
                item.positions[0].copy(line.origin)
                // item.rate = 0.9 + Math.random() * 0.2
            }
        })
    }

    setLines()
    {
        this.year = {}
        this.lines = {}
        this.lines.items = []
        this.lines.activeElevation = 2.5
        this.lines.padding = 0.25
        
        const lineGroups = this.references.items.get('line')

        const colors = {
            blue: uniform(color('#5390ff')),
            orange: uniform(color('#ff8039')),
            purple: uniform(color('#b65fff')),
            green: uniform(color('#a2ffab'))
        }

        const yearOriginZ = this.references.items.get('year')[0].position.z
        this.year.keyframes = [] // [ distance from the start of the timeline, year ], in order

        for(const group of lineGroups)
        {
            // Only the stones listed in data/career.js are used, the others are hidden
            const job = careerData[group.userData.texture]
            if(!job)
            {
                group.traverse((child) => { child.visible = false })
                group.removeFromParent()
                continue
            }

            const line = {}
            line.group = group
            line.size = parseFloat(line.group.userData.size)
            line.hasEnd = line.group.userData.hasEnd

            // Year counter keyframes: the start and end of the rail are the job's start and end dates
            const distance = yearOriginZ - group.position.z
            this.year.keyframes.push([ distance, job.start ])
            this.year.keyframes.push([ distance + line.size, job.end ?? presentYear ])
            line.color = line.group.userData.color
            line.texture = this.game.resources[`${line.group.userData.texture}Texture`]

            line.stone = line.group.children.find(child => child.name.startsWith('stone'))
            line.stone.position.y = 0
            
            line.origin = line.group.position.clone()
            
            line.isIn = false
            line.isUp = false
            line.elevationTarget = 0
            line.offsetTarget = 0
            line.labelReveal = uniform(0)

            {
                line.textMesh = line.stone.children.find(child => child.name.startsWith('careerText'))

                const material = new THREE.MeshLambertNodeMaterial({ transparent: true })
                
                const baseColor = colors[line.color]

                material.outputNode = Fn(() =>
                {
                    const baseUv = uv().toVar()

                    step(baseUv.x, line.labelReveal).lessThan(0.5).discard()

                    const textureColor = texture(line.texture, baseUv)

                    const alpha = step(0.1, max(textureColor.r, textureColor.g))

                    const emissiveColor = baseColor.div(luminance(baseColor)).mul(1.7)

                    const maskColor = color('#251f2b')
                    const finalColor = mix(maskColor, emissiveColor, textureColor.r)
                    
                    return vec4(finalColor, alpha)
                })()

                // Mesh
                line.textMesh.castShadow = false
                line.textMesh.receiveShadow = false
                line.textMesh.material = material
            }

            this.lines.items.push(line)
        }

        this.lines.items.sort((a, b) => b.origin.z - a.origin.z)
        this.year.keyframes.sort((a, b) => a[0] - b[0] || a[1] - b[1])

        let i = 0
        for(const line of this.lines.items)
        {
            line.index = i++
        }

        // Debug
        if(this.game.debug.active)
        {
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.blue.value, 'blue')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.orange.value, 'orange')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.purple.value, 'purple')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.green.value, 'green')
        }
    }

    setYears()
    {
        this.year.group = this.references.items.get('year')[0]
        this.year.originZ = this.year.group.position.z
        this.year.size = 17
        this.year.offsetTarget = 0
        this.year.start = this.year.keyframes[0][1]
        this.year.current = this.year.start

        //    Digit indexes
        //
        //      --- 0 ---
        //    |           |
        //    5           1
        //    |           |
        //      --- 6 --- 
        //    |           |
        //    4           2
        //    |           |
        //      --- 3 ---

        const a = 255

        const digitData = new Uint8Array([
            a, a, a, a, a, a, 0, // 0
            0, a, a, 0, 0, 0, 0, // 1
            a, a, 0, a, a, 0, a, // 2
            a, a, a, a, 0, 0, a, // 3
            0, a, a, 0, 0, a, a, // 4
            a, 0, a, a, 0, a, a, // 5
            a, 0, a, a, a, a, a, // 6
            a, a, a, 0, 0, 0, 0, // 7
            a, a, a, a, a, a, a, // 8
            a, a, a, a, 0, a, a, // 9
        ])

        this.year.digitsTexture = new THREE.DataTexture(
            digitData,
            7,
            10,
            THREE.RedFormat,
            THREE.UnsignedByteType,
            THREE.UVMapping,
            THREE.ClampToEdgeWrapping,
            THREE.ClampToEdgeWrapping,
            THREE.NearestFilter,
            THREE.NearestFilter
        )
        this.year.digitsTexture.generateMipmaps = false
        this.year.digitsTexture.needsUpdate = true

        this.year.digits = []

        const digitMeshes = this.year.group.children.filter(child => child.name.startsWith('digit'))

        for(const mesh of digitMeshes)
        {
            const digit = {}
            digit.mesh = mesh
            digit.indexUniform = uniform(0)
            
            const material = new THREE.MeshBasicNodeMaterial()
            material.outputNode = vec4(1.7)

            material.positionNode = Fn(() =>
            {
                const barUv = uv(1).toVar()

                const uvY = digit.indexUniform.div(10).add(float(0.5).div(10))
                barUv.y.assign(uvY)

                const barActive = texture(this.year.digitsTexture, barUv).r

                const newPosition = positionGeometry.toVar()
                newPosition.y.subAssign(barActive.oneMinus())

                return newPosition
            })()

            digit.mesh.material = material

            this.year.digits.push(digit)
        }

        this.year.updateDigits = (year = 2025) =>
        {
            const yearString = `${year}`
            let i = 0
            for(const digit of this.year.digits)
            {
                digit.indexUniform.value = parseInt(yearString[i])
                i++
            }
        }

        this.year.updateDigits(this.year.current)

        // Distance along the timeline => year (piecewise linear between the keyframes)
        this.year.getYear = (distance) =>
        {
            const keyframes = this.year.keyframes
            if(distance <= keyframes[0][0])
                return keyframes[0][1]

            for(let i = 1; i < keyframes.length; i++)
            {
                const [ d0, y0 ] = keyframes[i - 1]
                const [ d1, y1 ] = keyframes[i]
                if(distance <= d1)
                    return d1 === d0 ? y1 : y0 + (y1 - y0) * (distance - d0) / (d1 - d0)
            }

            return keyframes[keyframes.length - 1][1]
        }

        // // Test mesh
        // const mesh = new THREE.Mesh(
        //     new THREE.PlaneGeometry(2, 2),
        //     new THREE.MeshBasicMaterial({ map: this.year.digitsTexture, side: THREE.DoubleSide })
        // )
        // mesh.position.y = 4
        // mesh.position.z = -30
        // mesh.position.x = -10
        // this.game.scene.add(mesh)
    }

    setBoards()
    {
        // One info board per job, on the far side of the road (seen from the camera). Only the closest one is shown.
        const accents = { blue: '#5390ff', orange: '#ff8039', purple: '#b65fff', green: '#7be38a' }

        this.boards = { items: [], active: null }

        for(const line of this.lines.items)
        {
            const key = line.group.userData.texture
            const job = careerData[key]
            const detail = careerDetails[key]
            if(!job || !detail)
                continue

            const span = Math.min(line.size, 6)
            const board = {}
            board.key = key
            board.centerZ = line.origin.z - span * 0.5
            board.halfRange = span * 0.5 + 3
            board.instance = new InfoBoard({
                width: 6,
                height: 3.9,
                title: job.company,
                subtitle: `${job.role}  ·  ${detail.dates}`,
                meta: detail.location,
                bullets: detail.bullets,
                chips: detail.tech,
                accent: accents[line.color] ?? '#b65fff',
                // Screen-left of the road for the default camera (azimuth 45deg): towards -x and +z.
                // Kept low and close so it stays in the sharp middle band of the tilt-shift blur
                position: new THREE.Vector3(line.origin.x - 3.7, 2.3, board.centerZ + 3.7)
            })

            this.boards.items.push(board)
        }

        // The area stops updating when it leaves the view, so hide the board then
        this.events.on('frustumOut', () =>
        {
            if(this.boards.active)
            {
                this.boards.active.instance.hide()
                this.boards.active = null
            }
        })
    }

    /**
     * Extra 3D layer on the career road, built at runtime from data/career.js:
     * - a "you are here" pointer that follows the car along the road
     * Plain materials, so they only show once the intro reveal is over and only while the car is in the area.
     */
    setExtras()
    {
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const accents = { blue: '#5390ff', orange: '#ff8039', purple: '#b65fff', green: '#7be38a' }

        this.extras = { group: new THREE.Group(), chips: [], reduced }
        this.extras.group.visible = false
        this.game.scene.add(this.extras.group)
        this.events.on('frustumOut', () => { this.extras.group.visible = false }) // The area stops updating out of view

        // Year ticks and floating tech chips were tried here and removed: they overlapped the job boards and each other.
        // The year counter and the stack listed on each board already carry that information.
        this.extras.tickX = this.lines.items[0].origin.x + 3.4

        // "You are here" pointer
        const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4), new THREE.MeshLambertNodeMaterial({ color: '#ff4d8d' }))
        pointer.rotation.z = Math.PI * 0.5 // Points toward the road
        pointer.position.set(this.extras.tickX - 1.6, 0.6, 0)
        this.extras.pointer = pointer
        this.extras.group.add(pointer)
    }

    updateExtras()
    {
        const extras = this.extras
        if(!extras)
            return

        const visible = this.game.reveal.step === 2 && this.isIn
        extras.group.visible = visible
        if(!visible)
            return

        const player = this.game.player.position
        const time = this.game.ticker.elapsedScaled

        extras.pointer.position.z = player.z
        if(!extras.reduced)
            extras.pointer.position.x = extras.tickX - 1.6 + Math.sin(time * 3) * 0.15
    }

    updateBoards()
    {
        // Closest board in range, only while the car is in the area
        let closest = null
        let closestDistance = Infinity

        if(this.isIn)
        {
            for(const board of this.boards.items)
            {
                const distance = Math.abs(this.game.player.position.z - board.centerZ)
                if(distance < board.halfRange && distance < closestDistance)
                {
                    closest = board
                    closestDistance = distance
                }
            }
        }

        if(closest !== this.boards.active)
        {
            if(this.boards.active)
                this.boards.active.instance.hide()
            if(closest)
            {
                closest.instance.show()
                this.game.achievements.setProgress('jobs', closest.key)
            }
            this.boards.active = closest
        }
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'career')
        })
    }

    update()
    {
        this.updateBoards()
        this.updateExtras()

        // Lines
        for(const line of this.lines.items)
        {
            const delta = line.origin.z - this.game.player.position.z

            // Is in
            if(delta > - this.lines.padding && delta < line.size + this.lines.padding * 2)
            {
                if(!line.isIn)
                {
                    line.isIn = true
                    gsap.to(line.labelReveal, { value: 1, duration: 1, delay: 0.3, overwrite: true, ease: 'power2.inOut' })
                }
            }

            // Is out
            else
            {
                if(line.isIn)
                {
                    line.isIn = false
                    gsap.to(line.labelReveal, { value: 0, duration: 1, overwrite: true, ease: 'power2.inOut' })
                }
            }

            // Elevation
            if(line.isIn)
            {
                if(!line.isUp)
                {
                    line.isUp = true
                    this.sounds.stoneOut.play(line)
                }
            }
            else
            {
                if(delta > line.size)
                {
                    if(line.hasEnd)
                    {
                        if(line.isUp)
                        {
                            line.isUp = false
                            gsap.delayedCall(0.3, () =>
                            {
                                this.sounds.stoneIn.play(line)
                            })
                        }
                    }
                }
                else
                {
                    if(line.isUp)
                    {
                        line.isUp = false
                        gsap.delayedCall(0.3, () =>
                        {
                            this.sounds.stoneIn.play(line)
                        })
                    }
                }
            }

            line.elevationTarget = line.isUp ? this.lines.activeElevation : 0
            line.stone.position.y += (line.elevationTarget - line.stone.position.y) * this.game.ticker.deltaScaled * 3

            // Position
            if(line.isIn)
            {
                if(line.stone.position.y > 1)
                    line.offsetTarget = - clamp(delta, 0, line.size)
            }
            else
            {
                // End
                if(delta > line.size)
                    line.offsetTarget = - line.size
                // Start
                else
                    line.offsetTarget = 0
            }

            line.stone.position.z += (line.offsetTarget - line.stone.position.z) * this.game.ticker.deltaScaled * 10
        }

        // Year
        const delta = this.year.originZ - this.game.player.position.z

        if(delta > this.year.size)
            this.year.offsetTarget = this.year.size
        else if(delta < 0)
            this.year.offsetTarget = 0
        else
            this.year.offsetTarget = delta

        const finalPositionZ = this.year.originZ - this.year.offsetTarget
        this.year.group.position.z += (finalPositionZ - this.year.group.position.z) * this.game.ticker.deltaScaled * 10

        const yearCurrent = Math.floor(this.year.getYear(this.year.offsetTarget))

        if(yearCurrent !== this.year.current)
        {
            this.year.current = yearCurrent
            this.year.updateDigits(this.year.current)
        }
    }
}