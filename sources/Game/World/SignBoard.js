import * as THREE from 'three/webgpu'
import { Fn, If, attribute, color, mix, step, texture, uniform, uv } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import gsap from 'gsap'
import { Game } from '../Game.js'
import { MeshDefaultMaterial } from '../Materials/MeshDefaultMaterial.js'
import { roundedRect, wrapText } from '../utilities/infoCard.js'

const YAW = Math.PI * 0.25 // Faces the default camera (azimuth 45deg)
const FONT_TITLE = '"Amatic SC", "Pally-Bold", sans-serif'
const FONT_BOLD = '"Pally-Bold", "Nunito", sans-serif'
const FONT_TEXT = '"Pally-Medium", "Nunito", sans-serif'
const CARD = '#121a2b'

// `accent` colours the card details, ribbon and arrows of one section
export const SIGN_THEMES = {
    orange: { accent: '#ff8a3d' },
    blue:   { accent: '#3d9bff' },
    purple: { accent: '#b46bff' },
    green:  { accent: '#2fc98d' },
    pink:   { accent: '#ff6aa6' },
    gold:   { accent: '#f0b02e' },
    teal:   { accent: '#22c3d6' },
    red:    { accent: '#ff5d5d' },
}

const WOOD = '#c97f4c'
const WOOD_DARK = '#8d4f36'
const WOOD_LIGHT = '#e29a60'

let boardMaterial = null // One material for all boards: the colour of each part is stored in its vertices

/**
 * A freestanding board built like the Lab one: wooden frame and title plank, a ribbon with the link,
 * a dark card as screen, arrow blocks on the sides and a wooden key sign while reading.
 * Cars collide with it. Pages turn by themselves every few seconds while the car is around.
 */
export class SignBoard
{
    constructor({
        id,
        title,
        x,
        z,
        theme = 'orange',
        topper = null,
        pages = [],
        width = 5.4,
        height = 3.3,
        yaw = YAW
    })
    {
        this.game = Game.getInstance()

        this.id = id
        this.title = title
        this.pages = pages
        this.theme = SIGN_THEMES[theme] ?? SIGN_THEMES.orange
        this.width = width
        this.height = height
        this.page = 0
        this.timer = 0
        this.pageDuration = 6.5
        this.reading = false

        this.group = new THREE.Group()
        this.group.position.set(x, 0, z)
        this.group.rotation.y = yaw
        this.game.scene.add(this.group)

        this.setStructure()
        this.setScreen()
        this.setPlank()
        this.setRibbon()
        this.setArrows()
        this.setKeySign()
        if(topper)
            this.setTopper(topper)
        this.setCollider(x, z, yaw)

        this.drawPage()
        this.updateTexts(true)
        this.waitForFonts()
        this.game.inputs.events.on('modeChange', () =>
        {
            this.updateTexts()
            this.drawPage()
            this.drawKeySign()
        })
    }

    // A box (or any geometry) painted one colour and moved into place, ready to be merged
    part(geometry, hex, x = 0, y = 0, z = 0)
    {
        const { r, g, b } = new THREE.Color(hex)
        const count = geometry.attributes.position.count
        const colors = new Float32Array(count * 3)
        for(let i = 0; i < count; i++)
            colors.set([ r, g, b ], i * 3)
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
        return geometry.translate(x, y, z)
    }

    box(width, height, depth, hex, x, y, z)
    {
        return this.part(new THREE.BoxGeometry(width, height, depth), hex, x, y, z)
    }

    // Parts that never move apart are one mesh, to keep draw calls low (there are eight boards)
    // Same lighting and shadows as the rest of the world. Only the big shapes cast a shadow
    solid(parts, parent = this.group, castShadow = true)
    {
        boardMaterial ??= new MeshDefaultMaterial({ colorNode: attribute('color', 'vec3'), hasWater: false })

        const geometry = mergeGeometries(parts)
        for(const part of parts)
            part.dispose()

        const mesh = new THREE.Mesh(geometry, boardMaterial)
        mesh.castShadow = castShadow
        mesh.receiveShadow = true
        parent.add(mesh)
        return mesh
    }

    // Flat painted face (text, card): a canvas that ignores lighting so it stays readable
    face(widthUnits, heightUnits, pxPerUnit, transparent = true)
    {
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(widthUnits * pxPerUnit)
        canvas.height = Math.round(heightUnits * pxPerUnit)

        const map = new THREE.CanvasTexture(canvas)
        map.colorSpace = THREE.SRGBColorSpace
        map.generateMipmaps = false
        map.minFilter = THREE.LinearFilter
        map.magFilter = THREE.LinearFilter

        const material = new THREE.MeshBasicNodeMaterial({ map, toneMapped: false, transparent })
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthUnits, heightUnits), material)
        return { canvas, context: canvas.getContext('2d'), texture: map, mesh }
    }

    setMaterials()
    {
        this.materials = {
            wood: this.lambert('#c97f4c'),
            woodDark: this.lambert('#8d4f36'),
            woodLight: this.lambert('#e29a60'),
            accent: this.lambert(this.theme.accent),
        }
    }

    setStructure()
    {
        const { width, height } = this
        this.clearance = 0.55
        this.screenCenterY = this.clearance + height / 2
        this.plankY = this.clearance + height + 0.62
        this.top = this.plankY + 0.45

        // Posts with a foot and a cap
        const parts = []
        const postHeight = this.top + 0.1
        for(const side of [ -1, 1 ])
        {
            const x = side * (width / 2 + 0.3)
            parts.push(
                this.box(0.36, postHeight, 0.36, WOOD_DARK, x, postHeight / 2, -0.08),
                this.box(0.66, 0.2, 0.66, WOOD_DARK, x, 0.1, -0.08),
                this.box(0.48, 0.16, 0.48, WOOD_LIGHT, x, postHeight + 0.08, -0.08)
            )
        }

        // Frame behind the screen and the beam under it
        parts.push(
            this.box(width + 0.36, height + 0.3, 0.18, WOOD, 0, this.screenCenterY, -0.04),
            this.box(width + 0.9, 0.26, 0.36, WOOD_LIGHT, 0, this.clearance - 0.13, 0.04)
        )
        this.solid(parts)
    }

    setScreen()
    {
        // 1 world unit = 180 px keeps the text crisp and the canvas small
        const front = this.face(this.width, this.height, 180, false)
        this.canvas = front.canvas
        this.context = front.context
        this.texture = front.texture

        // The page being replaced, for the transition
        this.canvasOld = document.createElement('canvas')
        this.canvasOld.width = this.canvas.width
        this.canvasOld.height = this.canvas.height
        this.contextOld = this.canvasOld.getContext('2d') // A canvas without a context cannot be uploaded to the GPU
        this.textureOld = new THREE.CanvasTexture(this.canvasOld)
        this.textureOld.colorSpace = THREE.SRGBColorSpace
        this.textureOld.generateMipmaps = false
        this.textureOld.minFilter = THREE.LinearFilter

        // Same wipe with parallax as the Lab screen
        this.wipe = { progress: uniform(1), direction: uniform(1) }
        front.mesh.material.colorNode = Fn(() =>
        {
            const uvOld = uv().toVar()
            const uvNew = uv().toVar()
            uvNew.x.addAssign(this.wipe.progress.oneMinus().mul(-0.25).mul(this.wipe.direction))
            uvOld.x.addAssign(this.wipe.progress.mul(0.25).mul(this.wipe.direction))

            const reveal = uv().x.toVar()
            If(this.wipe.direction.greaterThan(0), () =>
            {
                reveal.assign(reveal.oneMinus())
            })

            // A thin glowing edge leads the new page in
            const edge = step(this.wipe.progress.sub(reveal).abs(), 0.008).mul(step(this.wipe.progress, 0.99))
            const pages = mix(texture(this.texture, uvNew).rgb, texture(this.textureOld, uvOld).rgb, step(this.wipe.progress, reveal))
            return mix(pages, color(this.theme.accent), edge)
        })()

        front.mesh.position.set(0, this.screenCenterY, 0.12)
        this.group.add(front.mesh)
    }

    // Wooden plank with the name, it flips over when the name changes (like the Lab title)
    setPlank()
    {
        const plankWidth = this.width + 0.9
        this.plank = { group: new THREE.Group(), text: null, shown: '' }
        this.plank.group.position.set(0, this.plankY, 0)
        this.group.add(this.plank.group)

        this.solid([
            this.box(plankWidth, 0.86, 0.3, WOOD, 0, 0, 0),
            ...[ -0.34, 0.34 ].map(y => this.box(plankWidth + 0.06, 0.09, 0.34, WOOD_DARK, 0, y, 0))
        ], this.plank.group)

        this.plank.face = this.face(plankWidth - 0.4, 0.66, 160)
        this.plank.face.mesh.position.set(0, 0, 0.16)
        this.plank.group.add(this.plank.face.mesh)
    }

    // Coloured ribbon under the plank: the link of the page, or how to read it
    setRibbon()
    {
        const width = this.width * 0.82
        this.ribbon = { group: new THREE.Group(), text: null, shown: '' }
        this.ribbon.group.position.set(0, this.clearance + this.height + 0.04, 0.26)
        this.group.add(this.ribbon.group)

        this.ribbon.body = this.solid([ this.box(1, 0.36, 0.1, this.theme.accent, 0, 0, 0) ], this.ribbon.group, false)
        this.ribbon.face = this.face(width, 0.34, 160)
        this.ribbon.face.mesh.position.set(0, 0, 0.06)
        this.ribbon.group.add(this.ribbon.face.mesh)
    }

    setArrows()
    {
        this.arrows = []
        for(const side of [ -1, 1 ])
        {
            const group = new THREE.Group()
            group.position.set(side * (this.width / 2 + 0.3), this.screenCenterY, 0.3)
            group.visible = this.pages.length > 1
            this.group.add(group)

            const body = this.solid([ this.box(0.66, 0.58, 0.24, this.theme.accent, 0, 0, 0) ], group, false)

            const arrow = this.face(0.5, 0.44, 128)
            const c = arrow.context
            const { width: W, height: H } = arrow.canvas
            c.translate(W / 2, H / 2)
            c.scale(side, 1)
            c.fillStyle = '#ffffff'
            c.beginPath()
            c.moveTo(26, 0); c.lineTo(-2, -26); c.lineTo(-2, -10); c.lineTo(-26, -10); c.lineTo(-26, 10); c.lineTo(-2, 10); c.lineTo(-2, 26); c.closePath()
            c.fill()
            arrow.texture.needsUpdate = true
            arrow.mesh.position.set(0, 0, 0.13)
            group.add(arrow.mesh)

            this.arrows.push({ side, group, body, x: group.position.x })
        }
    }

    // Wooden stand with the keys, only there while reading (like the Lab blackboard)
    setKeySign()
    {
        const group = new THREE.Group()
        group.position.set(-(this.width / 2 + 1.05), 0, 1.8) // In front of the bushes, beside the arrow
        group.rotation.y = 0.2
        group.visible = false
        this.group.add(group)

        this.solid([
            this.box(0.22, 2.1, 0.22, WOOD_DARK, 0, 1.05, -0.1),
            this.box(1.5, 1.95, 0.16, WOOD, 0, 2.8, -0.08) // High enough to read over bushes
        ], group)

        const sign = this.face(1.34, 1.78, 200)
        sign.mesh.position.set(0, 2.8, 0.02)
        group.add(sign.mesh)

        // Invisible click areas on the OPEN and EXIT rows
        const row = () =>
        {
            const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.36), new THREE.MeshBasicNodeMaterial({ visible: false })) // Clickable, never drawn
            mesh.position.z = 0.04
            group.add(mesh)
            return mesh
        }

        this.keySign = { group, face: sign, openRow: row(), exitRow: row() }
        this.drawKeySign()
    }

    drawKeySign()
    {
        const { canvas, context: c, texture: map } = this.keySign.face
        const W = canvas.width
        const H = canvas.height
        const gamepad = this.game.inputs.mode === 2
        const hasLink = this.currentLink !== null && this.currentLink !== undefined

        const rows = []
        if(this.pages.length > 1)
            rows.push([ 'NEXT', '→' ], [ 'PREV', '←' ])
        if(hasLink && !gamepad)
            rows.push([ 'OPEN', '↵' ])
        rows.push([ 'EXIT', gamepad ? (this.game.inputs.gamepad.type === 'xbox' ? 'A' : '✕') : 'ESC' ])

        c.clearRect(0, 0, W, H)
        c.fillStyle = '#231a22'
        roundedRect(c, 0, 0, W, H, 18)
        c.fill()

        const rowHeight = H / Math.max(rows.length, 4)
        const top = (H - rowHeight * rows.length) / 2
        c.textBaseline = 'middle'
        c.fillStyle = '#ffffff'
        rows.forEach(([ label, key ], index) =>
        {
            const y = top + rowHeight * (index + 0.5)
            c.font = `700 72px ${FONT_TITLE}`
            c.textAlign = 'left'
            c.fillText(label, 26, y)
            c.textAlign = 'right'
            c.font = key.length > 1 ? `700 50px ${FONT_TITLE}` : `700 60px ${FONT_BOLD}`
            c.fillText(key, W - 26, y)

            // Keep the click areas on their rows
            const mesh = label === 'OPEN' ? this.keySign.openRow : label === 'EXIT' ? this.keySign.exitRow : null
            if(mesh)
                mesh.position.y = 2.8 + (0.5 - y / H) * 1.78
        })
        this.keySign.openRow.visible = hasLink && !gamepad
        map.needsUpdate = true
    }

    drawPlankText(text)
    {
        const { canvas, context: c, texture: map } = this.plank.face
        c.clearRect(0, 0, canvas.width, canvas.height)
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = '#fff7e8'
        this.fit(c, text, canvas.width - 40, 100, 50, FONT_TITLE, 700)
        c.fillText(text, canvas.width / 2, canvas.height / 2 + 4, canvas.width - 40)
        map.needsUpdate = true
    }

    drawRibbonText(text)
    {
        const { canvas, context: c, texture: map, mesh } = this.ribbon.face
        c.clearRect(0, 0, canvas.width, canvas.height)
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = '#ffffff'
        this.fit(c, text, canvas.width - 30, 48, 30, FONT_TITLE, 700)
        c.fillText(text, canvas.width / 2, canvas.height / 2 + 3, canvas.width - 30)
        map.needsUpdate = true

        // The ribbon is as wide as its text
        const used = Math.min(c.measureText(text).width + 60, canvas.width)
        this.ribbon.body.scale.x = used / canvas.width * mesh.geometry.parameters.width
    }

    // Half turn, swap the text while it faces away, finish with a little overshoot
    flip(part, text, draw, delay, immediate)
    {
        if(part.text === text && !immediate)
            return
        part.text = text

        if(immediate || !this.group.visible)
        {
            part.timeline?.kill()
            part.group.rotation.x = 0
            part.shown = text
            draw(text)
            return
        }

        part.timeline?.kill()
        part.group.rotation.x = 0
        part.timeline = gsap.timeline({ delay })
            .to(part.group.rotation, { x: Math.PI, duration: 0.35, ease: 'power2.in' })
            .add(() => { part.shown = part.text; draw(part.text) })
            .to(part.group.rotation, { x: Math.PI * 2, duration: 0.55, ease: 'back.out(2)' })
    }

    updateTexts(immediate = false)
    {
        const page = this.pages[this.page]
        const title = (this.reading ? page?.title : this.title) ?? this.title

        let ribbon = this.readerPrompt()
        if(this.reading)
        {
            const link = this.currentLink ?? (page?.meta?.includes('/') && !page.meta.includes(' ') ? page.meta : null)
            ribbon = link ? link.replace(/^(https?:\/\/|mailto:)(www\.)?/, '') : ''
        }
        // Nothing to link to: no ribbon
        this.ribbon.group.visible = ribbon !== ''

        this.flip(this.plank, title.toUpperCase(), text => this.drawPlankText(text), 0, immediate)
        this.flip(this.ribbon, ribbon.toUpperCase(), text => this.drawRibbonText(text), 0.15, immediate)
    }

    setTopper(type)
    {
        const navy = '#2a1f45'
        const gold = '#f2b632'
        const paper = '#fff7e8'
        // Sits on the top right corner of the frame, beside the title plank (never over the title)
        const y = this.top
        const cornerX = this.width / 2 - 0.25

        let parts
        let lift
        let scale
        if(type === 'cap')
        {
            parts = [
                this.box(0.75, 0.38, 0.75, navy, 0, -0.1, 0),
                this.part(new THREE.BoxGeometry(1.9, 0.1, 1.9).rotateY(Math.PI * 0.25), navy, 0, 0.14, 0),
                this.part(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), gold, 0, 0.23, 0),
                this.part(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8), gold, 0.93, -0.22, 0),
                this.part(new THREE.SphereGeometry(0.09, 10, 8), gold, 0.93, -0.64, 0)
            ]
            lift = 0.4
            scale = 0.5
        }
        else if(type === 'book')
        {
            parts = [
                this.box(0.1, 0.14, 1.1, this.theme.accent, 0, -0.02, 0),
                this.part(new THREE.BoxGeometry(0.9, 0.08, 1.1).rotateZ(0.16), paper, -0.45, 0, 0),
                this.part(new THREE.BoxGeometry(0.9, 0.08, 1.1).rotateZ(-0.16), paper, 0.45, 0, 0)
            ]
            lift = 0.3
            scale = 0.55
        }
        else
            return

        this.topperObject = this.solid(parts)
        this.topperObject.position.set(cornerX, y + lift, 0.05)
        this.topperObject.scale.setScalar(scale)
        this.topperBaseY = this.topperObject.position.y
    }

    setCollider(x, z, yaw)
    {
        const halfWidth = this.width / 2 + 0.6
        const halfHeight = (this.top + 0.5) / 2

        this.object = this.game.objects.add(
            null,
            {
                type: 'fixed',
                friction: 0.25,
                restitution: 0,
                position: { x, y: 0, z },
                rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
                colliders: [
                    { shape: 'cuboid', parameters: [ halfWidth, halfHeight, 0.4 ], position: { x: 0, y: halfHeight, z: 0 }, category: 'object' }
                ]
            }
        )
    }

    // Move the whole board (visual + collider), used to tune placement
    setPosition(x, z)
    {
        this.group.position.set(x, 0, z)
        this.object.physical.body.setTranslation({ x, y: 0, z }, true)
    }

    drawPage()
    {
        const page = this.pages[this.page]
        if(!page)
            return

        this.drawCard(this.context, page)
        this.texture.needsUpdate = true
    }

    // Keep what is on screen and wipe the new content over it
    transition(direction)
    {
        this.contextOld.drawImage(this.canvas, 0, 0)
        this.textureOld.needsUpdate = true
        this.drawPage()

        this.wipe.direction.value = direction
        gsap.fromTo(this.wipe.progress, { value: 0 }, { value: 1, duration: 0.9, ease: 'power3.inOut', overwrite: true })
    }

    readerPrompt()
    {
        const inputs = this.game.inputs
        if(inputs.mode === 3)
            return 'TAP INTERACT TO READ'
        if(inputs.mode === 2)
            return inputs.gamepad.type === 'xbox' ? 'PRESS A TO READ' : 'PRESS ✕ TO READ'
        return 'E / ENTER  ·  READ MORE'
    }

    // The dark card, in the style of the Lab cards. Short while driving past, complete while reading
    drawCard(c, page)
    {
        const W = this.canvas.width
        const H = this.canvas.height
        const accent = this.theme.accent
        const left = 52
        const fullWidth = W - left * 2
        const column = fullWidth - 250

        c.clearRect(0, 0, W, H)
        c.fillStyle = CARD
        c.fillRect(0, 0, W, H)

        // Faint grid and a frame, like the Lab cards
        c.fillStyle = 'rgba(255, 255, 255, 0.035)'
        for(let x = 0; x < W; x += 36) c.fillRect(x, 0, 2, H)
        for(let y = 0; y < H; y += 36) c.fillRect(0, y, W, 2)
        c.strokeStyle = accent
        c.lineWidth = 4
        roundedRect(c, 14, 14, W - 28, H - 28, 20)
        c.stroke()

        // Section badge and page counter
        c.textBaseline = 'alphabetic'
        c.textAlign = 'left'
        const badge = this.title.toUpperCase()
        c.font = `700 24px ${FONT_BOLD}`
        c.fillStyle = accent
        roundedRect(c, left, 46, c.measureText(badge).width + 36, 42, 21)
        c.fill()
        c.fillStyle = CARD
        c.fillText(badge, left + 18, 76)
        if(this.pages.length > 1)
        {
            c.textAlign = 'right'
            c.fillStyle = '#9aa6c4'
            c.fillText(`${this.page + 1} / ${this.pages.length}`, W - left, 76)
            c.textAlign = 'left'
        }

        // Icon in a double ring
        const iconX = W - 160
        const iconY = 205
        c.strokeStyle = accent
        c.lineWidth = 4
        c.beginPath(); c.arc(iconX, iconY, 104, 0, Math.PI * 2); c.stroke()
        c.globalAlpha = 0.35
        c.beginPath(); c.arc(iconX, iconY, 88, 0, Math.PI * 2); c.stroke()
        c.globalAlpha = 1
        this.drawPictogram(c, iconX, iconY, accent, CARD)

        c.textAlign = 'left'
        c.textBaseline = 'alphabetic'
        let y = 168
        c.fillStyle = '#ffffff'
        this.fit(c, page.title ?? '', column, this.reading ? 66 : 76, 38, FONT_BOLD, 700)
        c.fillText(page.title ?? '', left, y, column)

        y += 14
        const subtitle = this.wrapTo(c, page.subtitle ?? '', column, this.reading ? 34 : 40, 24, FONT_BOLD, 700, 2)
        c.fillStyle = accent
        for(const line of subtitle.lines)
        {
            y += subtitle.size + 8
            c.fillText(line, left, y, column)
        }

        // Facts such as dates and grades (links are on the ribbon instead)
        if(page.meta && !page.meta.includes('/') && !page.meta.includes('@'))
        {
            y += 52
            c.fillStyle = '#ffffff'
            this.fit(c, page.meta, column, this.reading ? 34 : 40, 24, FONT_TEXT, 500)
            c.fillText(page.meta, left, y, column)
        }

        // Chips, outlined
        const chips = page.chips ?? []
        if(chips.length)
        {
            let x = left
            y += 36
            c.font = `700 24px ${FONT_BOLD}`
            for(const chip of chips)
            {
                const width = c.measureText(chip).width + 36
                if(x + width > left + column) { x = left; y += 54 }
                c.strokeStyle = 'rgba(255, 255, 255, 0.4)'
                c.lineWidth = 2
                roundedRect(c, x, y, width, 44, 22)
                c.stroke()
                c.fillStyle = '#ffffff'
                c.fillText(chip, x + 18, y + 31)
                x += width + 12
            }
            y += 44
        }

        const bullets = page.bullets ?? []
        if(this.reading && bullets.length)
        {
            // Shrink until every bullet fits under the header
            const start = Math.max(y + 24, 322)
            const room = H - 40 - start
            let size = 32
            let blocks
            let total
            do
            {
                c.font = `500 ${size}px ${FONT_TEXT}`
                blocks = bullets.map(bullet => wrapText(c, bullet, fullWidth - 34))
                total = blocks.reduce((sum, lines) => sum + lines.length * size * 1.2 + size * 0.35, 0)
                if(total > room) size -= 1
            }
            while(total > room && size > 20)

            let line = start
            for(const lines of blocks)
            {
                c.fillStyle = accent
                c.beginPath()
                c.arc(left + 8, line + size * 0.68, 6, 0, Math.PI * 2)
                c.fill()
                c.fillStyle = '#e9ecf7'
                for(const text of lines)
                {
                    line += size * 1.2
                    c.fillText(text, left + 34, line - size * 0.22)
                }
                line += size * 0.35
            }
        }
        else
        {
            c.fillStyle = '#9aa6c4'
            c.textAlign = 'right'
            c.font = `500 22px ${FONT_TEXT}`
            c.fillText('Ranjeet Harishchandre', W - left, H - 42)
            c.textAlign = 'left'
        }
    }

    fit(c, text, maxWidth, start, minimum, family, weight)
    {
        let size = start
        c.font = `${weight} ${size}px ${family}`
        while(c.measureText(text).width > maxWidth && size > minimum)
        {
            size -= 2
            c.font = `${weight} ${size}px ${family}`
        }
        return size
    }

    wrapTo(c, text, maxWidth, size, minimum, family, weight, maxLines)
    {
        let lines = []
        for(; size >= minimum; size -= 2)
        {
            c.font = `${weight} ${size}px ${family}`
            lines = text ? wrapText(c, text, maxWidth) : []
            if(lines.length <= maxLines) break
        }
        size = Math.max(size, minimum)
        return { lines: lines.slice(0, maxLines), size }
    }

    drawPictogram(c, x, y, ink, cream)
    {
        c.save()
        c.translate(x, y)
        c.strokeStyle = ink
        c.fillStyle = ink
        c.lineWidth = 15
        c.lineCap = 'round'
        c.lineJoin = 'round'

        if(this.id === 'about')
        {
            c.fillStyle = ink
            c.font = '700 90px "Pally-Bold", "Nunito", sans-serif'
            c.textAlign = 'center'
            c.textBaseline = 'middle'
            c.fillText('RH', 0, 4)
        }
        else if(this.id === 'education')
        {
            c.beginPath(); c.moveTo(-72, -24); c.lineTo(0, -66); c.lineTo(72, -24); c.lineTo(0, 18); c.closePath(); c.fill()
            c.beginPath(); c.moveTo(-42, -3); c.lineTo(-42, 36); c.quadraticCurveTo(0, 68, 42, 36); c.lineTo(42, -3); c.stroke()
            c.beginPath(); c.moveTo(72, -24); c.lineTo(72, 35); c.stroke()
        }
        else if(this.id === 'research')
        {
            c.beginPath(); c.ellipse(0, 0, 72, 28, 0, 0, Math.PI * 2); c.stroke()
            c.beginPath(); c.ellipse(0, 0, 72, 28, Math.PI / 3, 0, Math.PI * 2); c.stroke()
            c.beginPath(); c.ellipse(0, 0, 72, 28, -Math.PI / 3, 0, Math.PI * 2); c.stroke()
            c.beginPath(); c.arc(0, 0, 13, 0, Math.PI * 2); c.fill()
        }
        else if(this.id === 'skills')
        {
            c.beginPath(); c.moveTo(-36, -56); c.lineTo(-76, 0); c.lineTo(-36, 56); c.stroke()
            c.beginPath(); c.moveTo(36, -56); c.lineTo(76, 0); c.lineTo(36, 56); c.stroke()
            c.beginPath(); c.moveTo(18, -70); c.lineTo(-18, 70); c.stroke()
        }
        else if(this.id === 'moreWork')
        {
            c.beginPath(); c.moveTo(-76, -36); c.lineTo(-18, -36); c.lineTo(0, -14); c.lineTo(76, -14); c.lineTo(64, 58); c.lineTo(-70, 58); c.closePath(); c.fill()
            c.fillStyle = cream
            c.fillRect(-58, 0, 116, 11)
        }
        else if(this.id === 'apps')
        {
            for(const [px, py] of [ [-50, -50], [12, -50], [-50, 12], [12, 12] ])
                c.fillRect(px, py, 42, 42)
        }
        else if(this.id === 'sideProjects')
        {
            c.beginPath()
            c.moveTo(8, -78); c.lineTo(-54, 8); c.lineTo(-8, 8); c.lineTo(-24, 76); c.lineTo(55, -20); c.lineTo(12, -20); c.closePath()
            c.fill()
        }
        else
        {
            c.beginPath()
            c.moveTo(-76, -46); c.lineTo(76, -46); c.lineTo(76, 48); c.lineTo(-76, 48); c.closePath(); c.stroke()
            c.beginPath(); c.moveTo(-76, -40); c.lineTo(0, 16); c.lineTo(76, -40); c.stroke()
        }
        c.restore()
    }

    waitForFonts()
    {
        if(!document.fonts || !document.fonts.load)
            return

        Promise.all([
            document.fonts.load('700 40px "Amatic SC"'),
            document.fonts.load('700 40px "Pally-Bold"'),
            document.fonts.load('500 40px "Pally-Medium"')
        ]).then(() =>
        {
            this.drawPage()
            this.updateTexts(true)
            this.drawKeySign()
        }).catch(() => {})
    }

    setPage(index, direction = index >= this.page ? 1 : -1)
    {
        this.page = (index + this.pages.length) % this.pages.length
        this.timer = 0
        this.onPageChange?.()
        this.updateTexts()
        this.transition(direction)
        this.drawKeySign()

        // Nudge the arrow that was used
        const arrow = this.arrows.find(item => item.side === direction)
        if(arrow && this.reading)
            gsap.fromTo(arrow.group.position, { x: arrow.x + arrow.side * 0.22 }, { x: arrow.x, duration: 0.5, ease: 'back.out(3)', overwrite: true })
    }

    // Called every tick by SignBoards (only does work when the car is around)
    update(player)
    {
        const distance = Math.hypot(player.x - this.group.position.x, player.z - this.group.position.z)
        if(distance > 24)
            return

        const delta = this.game.ticker.delta

        // Keep the page still while someone is reading. Nearby visitors can still
        // see the short road-side preview cycle.
        if(!this.reading && this.pages.length > 1)
        {
            this.timer += delta
            if(this.timer > this.pageDuration)
                this.setPage(this.page + 1, 1)
        }

        // Idle motion of the topper
        if(this.topperObject)
        {
            const time = this.game.ticker.elapsedScaled
            this.topperObject.position.y = this.topperBaseY + Math.sin(time * 1.6) * 0.06
            this.topperObject.rotation.y = Math.sin(time * 0.7) * 0.2
        }
    }

    setReading(reading)
    {
        this.reading = reading
        this.timer = 0
        this.onPageChange?.()
        this.updateTexts()
        this.transition(reading ? 1 : -1)
        this.drawKeySign()

        // The key sign pops up beside the board and sinks away again
        const { group } = this.keySign
        gsap.killTweensOf(group.scale)
        if(reading)
        {
            group.visible = true
            gsap.fromTo(group.scale, { x: 0.01, y: 0.01, z: 0.01 }, { x: 1, y: 1, z: 1, duration: 0.7, delay: 0.5, ease: 'back.out(2)' })
        }
        else
            gsap.to(group.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.25, ease: 'power2.in', onComplete: () => { group.visible = false } })

        // Arrows hop when the board opens
        if(reading)
            for(const arrow of this.arrows)
                gsap.fromTo(arrow.group.scale, { x: 0.4, y: 0.4, z: 0.4 }, { x: 1, y: 1, z: 1, duration: 0.6, delay: 0.35, ease: 'back.out(3)', overwrite: true })
    }
}
