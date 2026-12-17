import * as THREE from 'three/webgpu'
import { Game } from './Game.js'

export class Respawns
{
    constructor(defaultName = 'landing')
    {
        this.game = Game.getInstance()
        this.defaultName = defaultName

        this.setItems()
    }

    setItems()
    {
        this.items = new Map()

        // Areas removed from this fork, their respawn points must not be picked
        const removed = new Set([ 'altar', 'toilet', 'timeMachine', 'behindTheScene' ])

        for(const child of this.game.resources.respawnsReferencesModel.scene.children)
        {
            child.rotation.reorder('YXZ')

            let name = child.name.replace(/^respawn(.+)$/i, '$1')

            name = name.charAt(0).toLowerCase() + name.slice(1)

            const item = {
                name: name,
                position: new THREE.Vector3(
                    child.position.x,
                    4,
                    child.position.z
                ),
                rotation: child.rotation.y
            }

            // A slight northward heading gives the first drive a clear lane
            // and avoids sending a fresh spawn toward the explosive shortcut.
            if(name === 'landing')
                item.rotation = 0.34

            if(name === 'projects' || name === 'bridge')
                item.rotation = Math.PI / 4

            if(removed.has(name))
                continue

            this.items.set(name, item)
        }
    }

    getByName(name)
    {
        return this.items.get(name)
    }

    getDefault()
    {
        return this.items.get(this.defaultName)
    }

    getClosest(position)
    {
        let closestItem = null
        let closestDistance = Infinity

        this.items.forEach((item) =>
        {
            // Map pin points of the resume boards are not rescue points
            if(item.pinOnly)
                return

            const distance = Math.hypot(item.position.x - position.x, item.position.z - position.z)

            if(distance < closestDistance)
            {
                closestDistance = distance
                closestItem = item
            }
        })

        return closestItem
    }
}
