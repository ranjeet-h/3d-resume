// Generates the favicons from the "R" outline of Nunito Black (SIL OFL), see sources/data/letterGlyphs.json.
// Run with `npm run favicons`.
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'static/favicons')
const data = JSON.parse(fs.readFileSync(path.join(root, 'sources/data/letterGlyphs.json'), 'utf8'))
const glyph = data.glyphs.R

// Outline commands (y up) to SVG path (y down), scaled and centered in a 512 box
const buildPath = (glyphHeightRatio) =>
{
    const minX = 64, maxX = 654, minY = -9, maxY = 705
    const s = (512 * glyphHeightRatio) / (maxY - minY)
    const ox = (512 - (maxX - minX) * s) / 2 - minX * s
    const oy = (512 - (maxY - minY) * s) / 2 + maxY * s
    const X = (x) => (ox + x * s).toFixed(1)
    const Y = (y) => (oy - y * s).toFixed(1)
    return glyph.commands.map((c) =>
    {
        if(c[0] === 'M' || c[0] === 'L') return `${c[0]}${X(c[1])} ${Y(c[2])}`
        if(c[0] === 'Q') return `Q${X(c[1])} ${Y(c[2])} ${X(c[3])} ${Y(c[4])}`
        if(c[0] === 'C') return `C${X(c[1])} ${Y(c[2])} ${X(c[3])} ${Y(c[4])} ${X(c[5])} ${Y(c[6])}`
        return 'Z'
    }).join('') + 'Z'
}

const svg = (radius, glyphRatio) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1250"/><stop offset="1" stop-color="#7a2bd6"/></linearGradient></defs>
<rect width="512" height="512" rx="${radius}" fill="url(#g)"/>
<path d="${buildPath(glyphRatio)}" fill="#ffffff" fill-rule="nonzero"/>
</svg>`

const rounded = svg(112, 0.56)   // browser tab / vector icon
const fullBleed = svg(0, 0.46)   // maskable + apple touch, the OS crops the corners

fs.writeFileSync(path.join(out, 'favicon.svg'), rounded)
const png = (source, size, file) => sharp(Buffer.from(source)).resize(size, size).png().toFile(path.join(out, file))
await png(rounded, 96, 'favicon-96x96.png')
await png(fullBleed, 180, 'apple-touch-icon.png')
await png(fullBleed, 192, 'web-app-manifest-192x192.png')
await png(fullBleed, 512, 'web-app-manifest-512x512.png')

// favicon.ico: one 32x32 PNG image inside an ICO container
const png32 = await sharp(Buffer.from(rounded)).resize(32, 32).png().toBuffer()
const header = Buffer.alloc(22)
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4)
header.writeUInt8(32, 6); header.writeUInt8(32, 7); header.writeUInt8(0, 8); header.writeUInt8(0, 9)
header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12); header.writeUInt32LE(png32.length, 14); header.writeUInt32LE(22, 18)
fs.writeFileSync(path.join(out, 'favicon.ico'), Buffer.concat([ header, png32 ]))

fs.writeFileSync(path.join(out, 'site.webmanifest'), JSON.stringify({
    name: 'Ranjeet Harishchandre',
    short_name: 'Ranjeet',
    icons: [
        { src: '/favicons/web-app-manifest-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: '/favicons/web-app-manifest-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    theme_color: '#1b1228',
    background_color: '#1b1228',
    display: 'standalone',
}, null, 2) + '\n')
console.log('favicons written to static/favicons')
