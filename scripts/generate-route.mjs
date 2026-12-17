// Plans a drivable route between the 7 chapters from the top-down map image (static/ui/map/map-day.png)
// and writes sources/data/route.js. The route feeds the ground guide arrows and the auto tour.
//   npm run route          (writes the data file, plus a preview PNG at /tmp/route-preview.png when PREVIEW is set)
// The map covers the whole terrain (192 units) centred on the origin. Pixel colours tell what is driveable:
// sand, tarmac and kerbs are cheap, grass costs more, trees and props are avoided, water and the sea are blocked.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SIZE = 192
const N = 512 // Grid resolution
const CELL = SIZE / N

// Chapter points, in order (same as data/chapters.js: respawn of each area, the proof chapter uses its own target)
const stops = [
    { id: 'hello', x: 39.5, z: 37.8 },
    { id: 'journey', x: 26.3, z: 9.6 },
    { id: 'work', x: 35.8, z: 17.6 },
    { id: 'lab', x: 17.9, z: 18.8 },
    { id: 'skills', x: 15.6, z: 36.4 },
    { id: 'proof', x: 61.9, z: 32.6 },
    { id: 'hire', x: 25.7, z: -14.5 },
]

const { data, info } = await sharp(path.join(root, 'static/ui/map/map-day.png')).resize(N, N).raw().toBuffer({ resolveWithObject: true })
const channels = info.channels

const toCell = (x, z) => [ Math.round((x / SIZE + 0.5) * N), Math.round((z / SIZE + 0.5) * N) ]
const toWorld = (i, j) => [ (i / N - 0.5) * SIZE, (j / N - 0.5) * SIZE ]

// Terrain class from the colour: returns a cost (Infinity = blocked)
const cost = new Float32Array(N * N)
for(let j = 0; j < N; j++)
{
    for(let i = 0; i < N; i++)
    {
        const o = (j * N + i) * channels
        const r = data[o]
        const g = data[o + 1]
        const b = data[o + 2]
        const max = Math.max(r, g, b)
        const min = Math.min(r, g, b)
        let c

        if(b > r + 5 && (g > r + 10 || max < 110))
            c = Infinity // Water and sea (teal / deep blue)
        else if(max - min < 45 && max < 150)
            c = 1 // Tarmac
        else if(r > 170 && r > g && g > b && g > 100)
            c = 1 // Sand (orange)
        else if(g > r && g > b)
            c = 3.5 // Grass
        else if(r > 150 && g < 120)
            c = 40 // Trees, red kerbs and props
        else
            c = 6 // Everything else (stones, props)

        cost[j * N + i] = c
    }
}

// Solid things that are not on the map image: the sign boards (sources/data/boards.js) and the runtime props.
// Cells inside these circles get a very high cost, so the route goes around them.
const { default: boards } = await import(path.join(root, 'sources/data/boards.js'))
const obstacles = [
    ...boards.map(board => ({ x: board.x, z: board.z, r: 4.2 })),
    { x: 39.3, z: 43.4, r: 1.8 }, // Start here sign
    { x: 7, z: 34.6, r: 2.2 }, // Skills forge rack sign
    { x: 10.5, z: 31.5, r: 3.2 }, // Cookie oven
    { x: 70.2, z: 26.6, r: 3.8 }, // GitHub wall
]
for(const obstacle of obstacles)
{
    const [ ci, cj ] = toCell(obstacle.x, obstacle.z)
    const reachCells = Math.ceil(obstacle.r / CELL)
    for(let dj = -reachCells; dj <= reachCells; dj++)
    {
        for(let di = -reachCells; di <= reachCells; di++)
        {
            const i = ci + di
            const j = cj + dj
            if(i < 0 || j < 0 || i >= N || j >= N || Math.hypot(di, dj) * CELL > obstacle.r)
                continue
            if(cost[j * N + i] !== Infinity)
                cost[j * N + i] = Math.max(cost[j * N + i], 400)
        }
    }
}

// Keep away from blocked cells and solid props (trees cost 40 or more); the car is about 2 units wide = 5 cells
const padded = Float32Array.from(cost)
const reach = 4
for(let j = 0; j < N; j++)
{
    for(let i = 0; i < N; i++)
    {
        if(cost[j * N + i] !== Infinity && cost[j * N + i] < 40)
            continue

        for(let dj = -reach; dj <= reach; dj++)
        {
            for(let di = -reach; di <= reach; di++)
            {
                const ii = i + di
                const jj = j + dj
                if(ii < 0 || jj < 0 || ii >= N || jj >= N)
                    continue

                const d = Math.hypot(di, dj)
                if(d <= reach && padded[jj * N + ii] !== Infinity)
                    padded[jj * N + ii] += (reach - d + 1) * 8
            }
        }
    }
}

// A* on the grid (8 neighbours)
const astar = (from, to) =>
{
    const [ si, sj ] = toCell(from.x, from.z)
    const [ ti, tj ] = toCell(to.x, to.z)
    const start = sj * N + si
    const goal = tj * N + ti
    const g = new Float32Array(N * N).fill(Infinity)
    const parent = new Int32Array(N * N).fill(-1)
    const closed = new Uint8Array(N * N)
    const heap = [ [ 0, start ] ]
    g[start] = 0

    const push = (item) =>
    {
        heap.push(item)
        let k = heap.length - 1
        while(k > 0)
        {
            const p = (k - 1) >> 1
            if(heap[p][0] <= heap[k][0])
                break
            ;[ heap[p], heap[k] ] = [ heap[k], heap[p] ]
            k = p
        }
    }
    const pop = () =>
    {
        const top = heap[0]
        const last = heap.pop()
        if(heap.length)
        {
            heap[0] = last
            let k = 0
            for(;;)
            {
                const l = k * 2 + 1
                const r = l + 1
                let m = k
                if(l < heap.length && heap[l][0] < heap[m][0]) m = l
                if(r < heap.length && heap[r][0] < heap[m][0]) m = r
                if(m === k) break
                ;[ heap[m], heap[k] ] = [ heap[k], heap[m] ]
                k = m
            }
        }
        return top
    }

    while(heap.length)
    {
        const [ , node ] = pop()
        if(closed[node])
            continue
        closed[node] = 1
        if(node === goal)
            break

        const ni = node % N
        const nj = (node / N) | 0
        for(let dj = -1; dj <= 1; dj++)
        {
            for(let di = -1; di <= 1; di++)
            {
                if(!di && !dj)
                    continue
                const ii = ni + di
                const jj = nj + dj
                if(ii < 0 || jj < 0 || ii >= N || jj >= N)
                    continue
                const next = jj * N + ii
                const c = padded[next]
                // The start and goal are always allowed (areas sit on sand, but some points touch props)
                if(c === Infinity && next !== goal)
                    continue
                const step = (di && dj ? Math.SQRT2 : 1) * (c === Infinity ? 1 : c)
                const candidate = g[node] + step
                if(candidate < g[next])
                {
                    g[next] = candidate
                    parent[next] = node
                    const h = Math.hypot(ti - ii, tj - jj)
                    push([ candidate + h, next ])
                }
            }
        }
    }

    const path = []
    for(let node = goal; node !== -1; node = parent[node])
    {
        path.push(toWorld(node % N, (node / N) | 0))
        if(node === start)
            break
    }
    return path.reverse()
}

// Douglas-Peucker simplification, then resample so points are at most `maxGap` apart
const simplify = (points, tolerance) =>
{
    if(points.length < 3)
        return points
    const [ ax, az ] = points[0]
    const [ bx, bz ] = points[points.length - 1]
    let index = 0
    let max = 0
    const length = Math.hypot(bx - ax, bz - az) || 1
    for(let i = 1; i < points.length - 1; i++)
    {
        const distance = Math.abs((bx - ax) * (az - points[i][1]) - (ax - points[i][0]) * (bz - az)) / length
        if(distance > max)
        {
            max = distance
            index = i
        }
    }
    if(max > tolerance)
        return [ ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance) ]
    return [ points[0], points[points.length - 1] ]
}

const round = (value) => Math.round(value * 10) / 10
const legs = []
for(let k = 0; k < stops.length - 1; k++)
{
    // The departure lane avoids the explosive shortcut, and Proof parks on the clear approach
    // beside the plaza rather than on the sculpture itself.
    const from = stops[k]
    const to = stops[k + 1]
    const via = k === 0 ? [ { x: 50.1, z: 34.09 } ] : []
    const checkpoints = [ from, ...via, to ]
    const raw = []
    for(let segment = 0; segment < checkpoints.length - 1; segment++)
        raw.push(...astar(checkpoints[segment], checkpoints[segment + 1]).slice(segment ? 1 : 0))
    let points = simplify(raw, 0.9)
    if(from.id === 'proof' && to.id === 'hire')
        points = points.filter(([ x, z ]) => !(Math.abs(x - 63) < 0.2 && Math.abs(z - 34.9) < 0.2))
    legs.push({ from: stops[k].id, to: stops[k + 1].id, points: points.map(([ x, z ]) => [ round(x), round(z) ]) })
    console.log(`${stops[k].id} -> ${stops[k + 1].id}: ${raw.length} cells, ${points.length} waypoints`)
}

const output = `// Drivable route through the 7 chapters (world x, z). Generated by scripts/generate-route.mjs (\`npm run route\`)
// from the top-down map image. Used by the ground guide arrows (Game/World/GuideTrail.js) and the auto tour.
// Edit by hand if a leg clips a prop: the points are plain world coordinates.

export default ${JSON.stringify(legs, null, 4).replace(/\n\s+(-?[\d.]+),\n\s+(-?[\d.]+)\n\s+\]/g, ' $1, $2 ]').replace(/\[\n\s+(-?[\d.]+), /g, '[ $1, ')}
`
fs.writeFileSync(path.join(root, 'sources/data/route.js'), output)
console.log('sources/data/route.js written')

// Preview: draw the route on the map
if(process.env.PREVIEW)
{
    const preview = Buffer.from(data)
    for(const leg of legs)
    {
        for(let k = 0; k < leg.points.length - 1; k++)
        {
            const [ x0, z0 ] = toCell(...leg.points[k])
            const [ x1, z1 ] = toCell(...leg.points[k + 1])
            const steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0), 1)
            for(let s = 0; s <= steps; s++)
            {
                const x = Math.round(x0 + (x1 - x0) * s / steps)
                const z = Math.round(z0 + (z1 - z0) * s / steps)
                for(let d = -1; d <= 1; d++)
                {
                    const o = ((z + d) * N + x) * channels
                    preview[o] = 255
                    preview[o + 1] = 0
                    preview[o + 2] = 255
                }
            }
        }
    }
    for(const stop of stops)
    {
        const [ x, z ] = toCell(stop.x, stop.z)
        for(let dj = -4; dj <= 4; dj++)
            for(let di = -4; di <= 4; di++)
            {
                const o = ((z + dj) * N + (x + di)) * channels
                preview[o] = 0
                preview[o + 1] = 0
                preview[o + 2] = 0
            }
    }
    await sharp(preview, { raw: { width: N, height: N, channels } }).resize(1024, 1024, { kernel: 'nearest' }).png().toFile(process.env.PREVIEW)
    console.log('preview ->', process.env.PREVIEW)
}
