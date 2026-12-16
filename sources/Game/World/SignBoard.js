import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import { drawInfoCard } from '../utilities/infoCard.js'

const YAW = Math.PI * 0.25 // Faces the default camera (azimuth 45deg)

export const SIGN_THEMES = {
    orange: { wood: '#d99a55', frame: '#8f5a2c', accent: '#ff8039' },
    blue:   { wood: '#8fb0dc', frame: '#3f5f93', accent: '#2f9bff' },
    purple: { wood: '#b79ae0', frame: '#6a45a8', accent: '#a257ff' },
    green:  { wood: '#8fd19c', frame: '#3f8a52', accent: '#1fb87a' },
    pink:   { wood: '#f0a3bf', frame: '#a8456f', accent: '#ff5c9a' },
    gold:   { wood: '#e8c36a', frame: '#9a7418', accent: '#e8a317' },
    teal:   { wood: '#7fd4d0', frame: '#2f7f86', accent: '#1fb5c4' },
    red:    { wood: '#e89a93', frame: '#9c3a3a', accent: '#ef4d4d' },
}

/**
 * A freestanding wooden sign with a dark screen that shows several pages (one after the other),
 * in the spirit of the projects board. Built at runtime, one theme colour per board.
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

        this.group = new THREE.Group()
        this.group.position.set(x, 0, z)
        this.group.rotation.y = yaw
        this.game.scene.add(this.group)

        this.setMaterials()
        this.setStructure()
        this.setScreen()
        this.setTitle()
        if(topper)
            this.setTopper(topper)
        this.setCollider(x, z, yaw)

        this.drawPage()
        this.waitForFonts()
    }

    lambert(color)
    {
        return new THREE.MeshLambertNodeMaterial({ color })
    }

    mesh(geometry, material, x, y, z)
    {
        const mesh = new THREE.Mesh(geometry, material)
        mesh.position.set(x, y, z)
        mesh.castShadow = true
        mesh.receiveShadow = true
        this.group.add(mesh)
        return mesh
    }

    setMaterials()
    {
        this.materials = {
            wood: this.lambert(this.theme.wood),
            frame: this.lambert(this.theme.frame),
            accent: this.lambert(this.theme.accent),
        }
    }

    setStructure()
    {
        const { width, height } = this
        this.clearance = 0.55
        this.screenCenterY = this.clearance + height / 2
        this.top = this.clearance + height + 0.2

        // Posts
        const postHeight = this.top + 0.5
        for(const side of [ -1, 1 ])
        {
            this.mesh(new THREE.BoxGeometry(0.3, postHeight, 0.3), this.materials.frame, side * (width / 2 + 0.3), postHeight / 2, 0)
            this.mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), this.materials.frame, side * (width / 2 + 0.3), 0.09, 0)
        }

        // Frame behind the screen
        this.mesh(new THREE.BoxGeometry(width + 0.5, height + 0.4, 0.18), this.materials.wood, 0, this.screenCenterY, -0.02)

        // Planks under the screen
        this.mesh(new THREE.BoxGeometry(width + 0.9, 0.2, 0.3), this.materials.frame, 0, this.clearance - 0.1, 0.02)
    }

    setScreen()
    {
        // 1 world unit = 180 px keeps the text crisp and the canvas small
        const pxPerUnit = 180
        this.canvas = document.createElement('canvas')
        this.canvas.width = Math.round(this.width * pxPerUnit)
        this.canvas.height = Math.round(this.height * pxPerUnit)
        this.context = this.canvas.getContext('2d')

        this.texture = new THREE.CanvasTexture(this.canvas)
        this.texture.colorSpace = THREE.SRGBColorSpace
        this.texture.generateMipmaps = false
        this.texture.minFilter = THREE.LinearFilter
        this.texture.magFilter = THREE.LinearFilter

        const material = new THREE.MeshBasicNodeMaterial({ map: this.texture, toneMapped: false })
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), material)
        screen.position.set(0, this.screenCenterY, 0.1)
        this.group.add(screen)
    }

    setTitle()
    {
        // Title plank on top of the frame, same look as the projects board name plate
        const plankWidth = Math.min(this.width * 0.62, 3.4)
        const plankHeight = 0.78
        const y = this.clearance + this.height + 0.2 + plankHeight / 2 + 0.05
        this.mesh(new THREE.BoxGeometry(plankWidth, plankHeight, 0.22), this.materials.accent, 0, y, 0.02)

        const pxPerUnit = 200
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(plankWidth * pxPerUnit)
        canvas.height = Math.round(plankHeight * pxPerUnit)
        const context = canvas.getContext('2d')

        this.titleCanvas = { canvas, context, texture: new THREE.CanvasTexture(canvas) }
        this.titleCanvas.texture.colorSpace = THREE.SRGBColorSpace
        this.titleCanvas.texture.generateMipmaps = false
        this.titleCanvas.texture.minFilter = THREE.LinearFilter

        const plate = new THREE.Mesh(
            new THREE.PlaneGeometry(plankWidth, plankHeight),
            new THREE.MeshBasicNodeMaterial({ map: this.titleCanvas.texture, toneMapped: false, transparent: true })
        )
        plate.position.set(0, y, 0.14)
        this.group.add(plate)

        this.titleY = y
        this.top = y + plankHeight / 2
        this.drawTitle()
    }

    drawTitle()
    {
        const { canvas, context: c, texture } = this.titleCanvas
        c.clearRect(0, 0, canvas.width, canvas.height)
        c.fillStyle = '#ffffff'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        // Shrink the font until the title fits the plank (long names like SIDE PROJECTS)
        const text = this.title.toUpperCase()
        let size = 96
        c.font = `700 ${size}px "Pally-Bold", "Nunito", sans-serif`
        while(c.measureText(text).width > canvas.width - 50 && size > 40)
        {
            size -= 4
            c.font = `700 ${size}px "Pally-Bold", "Nunito", sans-serif`
        }
        c.fillText(text, canvas.width / 2, canvas.height / 2 + 6)
        texture.needsUpdate = true
    }

    setTopper(type)
    {
        const navy = this.lambert('#2a1f45')
        const gold = this.lambert('#f2b632')
        const paper = this.lambert('#fff7e8')
        const cover = this.lambert(this.theme.accent)
        // Sits on the top right corner of the frame, beside the title plank (never over the title)
        const y = this.clearance + this.height + 0.2 + 0.05
        const cornerX = this.width / 2 - 0.45

        if(type === 'cap')
        {
            const cap = new THREE.Group()
            cap.position.set(cornerX, y + 0.4, 0.05)
            cap.scale.setScalar(0.5)
            this.group.add(cap)
            const add = (geometry, material, px, py, pz) =>
            {
                const mesh = new THREE.Mesh(geometry, material)
                mesh.position.set(px, py, pz)
                mesh.castShadow = true
                cap.add(mesh)
                return mesh
            }
            add(new THREE.BoxGeometry(0.75, 0.38, 0.75), navy, 0, -0.1, 0)
            add(new THREE.BoxGeometry(1.9, 0.1, 1.9), navy, 0, 0.14, 0).rotation.y = Math.PI * 0.25
            add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), gold, 0, 0.23, 0)
            add(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8), gold, 0.93, -0.22, 0)
            add(new THREE.SphereGeometry(0.09, 10, 8), gold, 0.93, -0.64, 0)
            this.topperObject = cap
            this.topperBaseY = cap.position.y
        }
        else if(type === 'book')
        {
            const book = new THREE.Group()
            book.position.set(cornerX, y + 0.3, 0.05)
            book.scale.setScalar(0.55)
            this.group.add(book)
            const add = (geometry, material, px, py, pz) =>
            {
                const mesh = new THREE.Mesh(geometry, material)
                mesh.position.set(px, py, pz)
                mesh.castShadow = true
                book.add(mesh)
                return mesh
            }
            add(new THREE.BoxGeometry(0.1, 0.14, 1.1), cover, 0, -0.02, 0)
            add(new THREE.BoxGeometry(0.9, 0.08, 1.1), paper, -0.45, 0, 0).rotation.z = 0.16
            add(new THREE.BoxGeometry(0.9, 0.08, 1.1), paper, 0.45, 0, 0).rotation.z = -0.16
            this.topperObject = book
            this.topperBaseY = book.position.y
        }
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

        drawInfoCard(
            this.context,
            this.canvas.width,
            this.canvas.height,
            { ...page, accent: this.theme.accent },
            { panel: false, page: this.page, total: this.pages.length }
        )
        this.texture.needsUpdate = true
    }

    waitForFonts()
    {
        if(!document.fonts || !document.fonts.load)
            return

        Promise.all([
            document.fonts.load('700 40px "Pally-Bold"'),
            document.fonts.load('500 40px "Pally-Medium"')
        ]).then(() =>
        {
            this.drawPage()
            this.drawTitle()
        }).catch(() => {})
    }

    setPage(index)
    {
        this.page = (index + this.pages.length) % this.pages.length
        this.timer = 0
        this.drawPage()
    }

    // Called every tick by SignBoards (only does work when the car is around)
    update(player)
    {
        const distance = Math.hypot(player.x - this.group.position.x, player.z - this.group.position.z)
        if(distance > 24)
            return

        const delta = this.game.ticker.delta

        // Turn the page
        if(this.pages.length > 1)
        {
            this.timer += delta
            if(this.timer > this.pageDuration)
                this.setPage(this.page + 1)
        }

        // Idle motion of the topper
        if(this.topperObject)
        {
            const time = this.game.ticker.elapsedScaled
            this.topperObject.position.y = this.topperBaseY + Math.sin(time * 1.6) * 0.06
            this.topperObject.rotation.y = Math.sin(time * 0.7) * 0.2
        }
    }
}
