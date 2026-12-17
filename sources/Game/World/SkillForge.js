import * as THREE from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import gsap from 'gsap'
import { Game } from '../Game.js'
import { allSkills, categories } from '../../data/skills.js'

const STORAGE_KEY = 'ranjeetSkillsForged'
const TOKEN_SIZE = { width: 1.9, height: 0.62, depth: 0.2 }

/**
 * Skills Forge (Cookie area): every press on the interaction point shoots one skill token out of the oven.
 * Each token is a real physical object with the skill's name on it, coloured by category.
 * A rack of four category bars and the counter above the oven show how many skills were discovered.
 * Tokens are created on demand (nothing is built until the first press).
 */
export class SkillForge
{
    constructor(area)
    {
        this.game = Game.getInstance()
        this.area = area

        this.total = allSkills.length
        this.forged = this.load() // Number of skills discovered so far (persisted)
        this.lastForged = this.forged ? allSkills[this.forged - 1] : null
        this.tokens = []
        this.materialCache = new Map()

        this.geometry = new RoundedBoxGeometry(TOKEN_SIZE.width, TOKEN_SIZE.height, TOKEN_SIZE.depth, 2, 0.08)

        this.setRack()
        this.updateRack()
    }

    // ---------- State ----------

    load()
    {
        try
        {
            return Math.min(parseInt(localStorage.getItem(STORAGE_KEY) || '0') || 0, this.total)
        }
        catch(error)
        {
            return 0
        }
    }

    save()
    {
        try { localStorage.setItem(STORAGE_KEY, String(this.forged)) } catch(error) {}
    }

    get countByCategory()
    {
        const counts = {}
        allSkills.slice(0, this.forged).forEach(skill => { counts[skill.category] = (counts[skill.category] ?? 0) + 1 })
        return counts
    }

    // ---------- Tokens ----------

    createMaterial(skill)
    {
        if(this.materialCache.has(skill.name))
            return this.materialCache.get(skill.name)

        const canvas = document.createElement('canvas')
        canvas.width = 512
        canvas.height = 168
        const c = canvas.getContext('2d')

        const draw = () =>
        {
            c.fillStyle = skill.accent
            c.fillRect(0, 0, canvas.width, canvas.height)
            c.fillStyle = 'rgba(255, 255, 255, 0.22)'
            c.fillRect(0, 0, canvas.width, 12)
            c.strokeStyle = 'rgba(29, 23, 33, 0.55)'
            c.lineWidth = 10
            c.strokeRect(5, 5, canvas.width - 10, canvas.height - 10)

            c.textAlign = 'center'
            c.textBaseline = 'middle'
            c.fillStyle = '#1d1721'
            let size = 78
            c.font = `700 ${size}px "Pally-Bold", "Nunito", sans-serif`
            while(c.measureText(skill.name).width > canvas.width - 70 && size > 28)
            {
                size -= 4
                c.font = `700 ${size}px "Pally-Bold", "Nunito", sans-serif`
            }
            c.fillText(skill.name, canvas.width / 2, canvas.height / 2 + 6)

            texture.needsUpdate = true
        }

        const texture = new THREE.CanvasTexture(canvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        draw()
        if(document.fonts && document.fonts.load)
            document.fonts.load('700 40px "Pally-Bold"').then(draw).catch(() => {})

        const material = new THREE.MeshLambertNodeMaterial({ map: texture })
        this.materialCache.set(skill.name, material)
        return material
    }

    createToken(skill)
    {
        const mesh = new THREE.Mesh(this.geometry, this.createMaterial(skill))
        mesh.castShadow = true
        mesh.receiveShadow = true

        const position = this.area.cookies.spawnerPosition.clone()
        position.y += 99 // Parked out of the way until it is shot (like the cookies)
        mesh.position.copy(position)

        const object = this.game.objects.add(
            { model: mesh, updateMaterials: false, castShadow: true, receiveShadow: true, parent: this.game.scene },
            {
                type: 'dynamic',
                position: position.clone(),
                rotation: new THREE.Quaternion(),
                friction: 0.7,
                restitution: 0.1,
                mass: 0.06,
                sleeping: true,
                enabled: false,
                colliders: [ { shape: 'cuboid', parameters: [ TOKEN_SIZE.width / 2, TOKEN_SIZE.height / 2, TOKEN_SIZE.depth / 2 ], category: 'object' } ],
                waterGravityMultiplier: - 1
            }
        )

        return { skill, mesh, object }
    }

    // Shoots the next skill out of the oven
    forge()
    {
        const index = this.forged % this.total
        const skill = allSkills[index]
        const isNew = this.forged < this.total

        // Reuse the oldest token once everything is out (the pile never grows past the skill count)
        let token = this.tokens.find(item => item.skill === skill)
        if(!token)
        {
            token = this.createToken(skill)
            this.tokens.push(token)
        }

        const body = token.object.physical.body
        const spawn = this.area.cookies.spawnerPosition.clone()
        spawn.z += Math.random() - 0.5
        body.setTranslation(spawn, true)
        body.setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI * 0.5 * 0), true)
        body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        body.setAngvel({ x: 0, y: 0, z: 0 }, true)
        body.setEnabled(true)
        body.wakeUp()
        body.applyImpulse({
            x: (Math.random() - 0.5) * 0.12,
            y: 0.1 + Math.random() * 0.12,
            z: 0.34 + Math.random() * 0.1
        }, true)
        body.applyTorqueImpulse({ x: (Math.random() - 0.5) * 0.02, y: (Math.random() - 0.5) * 0.02, z: (Math.random() - 0.5) * 0.02 }, true)
        token.object.needsUpdate = true

        // Oven kick, counter, sound
        this.area.ovenHeat.scale.z = 2
        gsap.to(this.area.ovenHeat.scale, { z: 1, overwrite: true, duration: 2, delay: 0.2, ease: 'power1.inOut' })
        this.area.sounds.ding.play()

        if(isNew)
        {
            this.forged++
            this.lastForged = skill
            this.save()
            this.updateRack()
            this.area.counter.value = this.forged
            this.area.counter.update()
            this.game.achievements.setProgress('skills', skill.name)
            this.announce(skill)
        }
    }

    announce(skill)
    {
        const category = categories.find(item => item.id === skill.category)
        const counts = this.countByCategory
        const done = counts[category.id] === category.skills.length
        const first = counts[category.id] === 1

        let title = null
        let description = null

        if(this.forged === this.total)
        {
            title = 'All skills forged'
            description = `All ${this.total} skills discovered.`
        }
        else if(done)
        {
            title = `${category.title} complete`
            description = `${category.skills.length} of ${category.skills.length} forged.`
        }
        else if(first)
        {
            title = `Forging: ${category.title}`
            description = `${category.skills.length} skills in this category.`
        }

        if(!title)
            return

        const html = /* html */`
            <div class="top"><div class="title">${title}</div><div class="progress">${this.forged} / ${this.total}</div></div>
            <div class="bottom"><div class="description">${description}</div></div>
        `
        this.game.notifications.show(html, 'chapter', 3.5, null, `forge-${title}`)
    }

    // ---------- Category rack ----------

    setRack()
    {
        const width = 3.2
        const height = 2.0
        const pxPerUnit = 220

        this.rack = {}
        this.rack.canvas = document.createElement('canvas')
        this.rack.canvas.width = Math.round(width * pxPerUnit)
        this.rack.canvas.height = Math.round(height * pxPerUnit)
        this.rack.context = this.rack.canvas.getContext('2d')
        this.rack.texture = new THREE.CanvasTexture(this.rack.canvas)
        this.rack.texture.colorSpace = THREE.SRGBColorSpace
        this.rack.texture.anisotropy = 4

        const group = new THREE.Group()
        group.position.set(RACK_POSITION.x, 0, RACK_POSITION.z)
        group.rotation.y = Math.PI * 0.25 // Faces the default camera

        const wood = new THREE.MeshLambertNodeMaterial({ color: '#8f5a2c' })
        const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, height + 0.3, 0.16), wood)
        frame.position.y = height / 2 + 0.7
        frame.castShadow = true
        group.add(frame)
        for(const side of [ -1, 1 ])
        {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.8, 0.2), wood)
            leg.position.set(side * (width / 2 - 0.2), 0.4, 0)
            leg.castShadow = true
            group.add(leg)
        }

        const screen = new THREE.Mesh(
            new THREE.PlaneGeometry(width, height),
            new THREE.MeshBasicNodeMaterial({ map: this.rack.texture, toneMapped: false })
        )
        screen.position.set(0, height / 2 + 0.7, 0.09)
        group.add(screen)

        group.visible = false
        this.game.scene.add(group)
        this.rack.group = group

        this.game.objects.add(null, {
            type: 'fixed',
            friction: 0.25,
            restitution: 0,
            position: { x: RACK_POSITION.x, y: 0, z: RACK_POSITION.z },
            rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * 0.25),
            colliders: [ { shape: 'cuboid', parameters: [ width / 2, 1.4, 0.12 ], position: { x: 0, y: 1.4, z: 0 }, category: 'object' } ]
        })

        this.game.ticker.events.on('tick', () =>
        {
            // Plain materials ignore the intro reveal mask
            this.rack.group.visible = this.game.reveal.step === 2
        }, 12)
    }

    updateRack()
    {
        const c = this.rack.context
        const { width, height } = this.rack.canvas

        c.fillStyle = '#1d1721'
        c.fillRect(0, 0, width, height)

        c.textAlign = 'left'
        c.textBaseline = 'alphabetic'
        c.fillStyle = '#ffffff'
        c.font = '700 48px "Pally-Bold", "Nunito", sans-serif'
        c.fillText('Skills Forge', 36, 58)

        c.textAlign = 'right'
        c.fillStyle = '#ffd35a'
        c.font = '700 40px "Pally-Bold", "Nunito", sans-serif'
        c.fillText(`${this.forged} / ${this.total}`, width - 36, 58)

        c.textAlign = 'left'
        c.fillStyle = this.lastForged?.accent ?? 'rgba(255, 255, 255, 0.68)'
        c.font = '700 28px "Pally-Bold", "Nunito", sans-serif'
        c.fillText(this.lastForged ? `Forged: ${this.lastForged.name}` : 'Forge a token at the oven', 36, 102)

        const counts = this.countByCategory
        const rowHeight = 74
        categories.forEach((category, i) =>
        {
            const y = 122 + i * rowHeight
            const count = counts[category.id] ?? 0
            const complete = count === category.skills.length

            c.textAlign = 'left'
            c.fillStyle = '#ffffff'
            c.font = '700 31px "Pally-Bold", "Nunito", sans-serif'
            c.fillText(`${category.title}${complete ? '  ✓' : ''}`, 36, y + 25)

            c.textAlign = 'right'
            c.fillStyle = category.accent
            c.font = '700 29px "Pally-Bold", "Nunito", sans-serif'
            c.fillText(`${count} / ${category.skills.length}`, width - 36, y + 25)

            c.fillStyle = 'rgba(255, 255, 255, 0.14)'
            c.fillRect(36, y + 37, width - 72, 14)
            c.fillStyle = category.accent
            c.fillRect(36, y + 37, (width - 72) * count / category.skills.length, 14)
        })

        this.rack.texture.needsUpdate = true
    }
}

// Standing sign with the category bars, next to the interaction point of the cookie stand
const RACK_POSITION = { x: 7, z: 34.6 }
