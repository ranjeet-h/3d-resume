// Generates the 3D career stone labels (static/career/*.png).
// Encoding expected by CareerArea's shader: red channel = glyphs, green channel = backing plate,
// transparent elsewhere. Sizes MUST match the original slot sizes (the stone text meshes have a fixed aspect ratio).
import sharp from 'sharp'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../static/career')
const FONT = 'Helvetica Neue, Helvetica, Arial, sans-serif'

// slot file name => [ width, height, lines ]
const labels = {
    careerHetic:           [ 316, 60, [ 'ZEALIT SOLUTIONS', 'REACT DEV INTERN' ] ],
    careerUzik:            [ 168, 60, [ 'STACKERA', 'SOFTWARE DEV' ] ],
    careerImmersiveGarden: [ 340, 60, [ 'RECRUITERFLOW', 'FRONTEND DEVELOPER' ] ],
    careerOnlineTeacher:   [ 332, 92, [ 'REVEAL HEALTHTECH', 'SOFTWARE ENGINEER', 'LEADS FRONTEND' ] ],
}

async function measure(text, size, weight)
{
    const font = `${weight === 900 ? 'Helvetica Neue Bold' : 'Helvetica Neue'} ${size}`
    const img = sharp({ text: { text: `<span foreground="white">${text}</span>`, font, rgba: true, dpi: 72 } })
    return (await img.metadata()).width
}

for(const [ name, [ W, H, lines ] ] of Object.entries(labels))
{
    const lineH = H / lines.length
    let shapes = ''

    for(let i = 0; i < lines.length; i++)
    {
        const text = lines[i]
        const weight = i === 0 ? 900 : 400
        // Largest font size whose measured width fits the slot
        let size = Math.floor(lineH * 0.92)
        let width = await measure(text, size, weight)
        while(width > W - 2 && size > 8)
        {
            size -= 1
            width = await measure(text, size, weight)
        }

        const top = i * lineH
        const baseline = top + lineH * 0.8
        shapes += `<rect x="0" y="${top}" width="${Math.min(W, width + 2)}" height="${lineH}" fill="#00ff00"/>`
        shapes += `<text x="1" y="${baseline}" font-family="${FONT}" font-weight="${weight}" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="#ff0000">${text}</text>`
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${shapes}</svg>`
    await sharp(Buffer.from(svg)).png().toFile(path.join(outDir, `${name}.png`))
    console.log('wrote', name, `${W}x${H}`)
}
