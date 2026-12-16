import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import { SignBoard } from './SignBoard.js'
import boardsData from '../../data/boards.js'

/**
 * All the multi-page sign boards of the world (data/boards.js).
 */
export class SignBoards
{
    constructor()
    {
        this.game = Game.getInstance()

        this.items = boardsData.map(data => new SignBoard(data))
        this.byId = new Map(this.items.map(item => [ item.id, item ]))

        // One respawn point per board, in front of it (used by the map pins and the chapter list)
        for(const item of this.items)
        {
            const data = boardsData.find(board => board.id === item.id)
            const spot = data.respawn ?? { x: item.group.position.x + 2.5, z: item.group.position.z + 2.5 }
            item.respawn = {
                name: `board-${item.id}`,
                position: new THREE.Vector3(spot.x, 4, spot.z),
                rotation: - Math.PI * 0.75, // car looks toward the board
                pinOnly: true
            }
            this.game.respawns.items.set(item.respawn.name, item.respawn)
        }

        this.revealed = false

        this.game.ticker.events.on('tick', () =>
        {
            // Plain materials ignore the intro reveal mask: keep the boards hidden until the intro is over
            const revealed = this.game.reveal.step === 2
            if(revealed !== this.revealed)
            {
                this.revealed = revealed
                for(const item of this.items)
                    item.group.visible = revealed
            }
            if(!revealed)
                return

            const player = this.game.player.position
            for(const item of this.items)
            {
                item.update(player)

                // Standing in front of a board counts as having read it
                if(Math.hypot(player.x - item.group.position.x, player.z - item.group.position.z) < 7)
                    this.game.achievements.setProgress('boards', item.id)
            }
        }, 12)

        for(const item of this.items)
            item.group.visible = false
    }
}
