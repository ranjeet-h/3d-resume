// Generates the project / lab slide images (static/projects/images, static/lab/images)
// from the `card` field of sources/data/projects.js and sources/data/lab.js.
import sharp from 'sharp'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import projects from '../sources/data/projects.js'
import lab from '../sources/data/lab.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const W = 1280
const H = 720
const FONT = 'Helvetica Neue, Helvetica, Arial, sans-serif'
const ACCENTS = [ '#ff8039', '#5390ff', '#b65fff', '#a2ffab', '#ff5e8a', '#ffd166' ]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Greedy word wrap on an approximate character budget
function wrap(text, maxChars)
{
    const lines = []
    let line = ''
    for(const word of text.split(' '))
    {
        if((line + ' ' + word).trim().length > maxChars)
        {
            lines.push(line)
            line = word
        }
        else
        {
            line = (line + ' ' + word).trim()
        }
    }
    if(line)
        lines.push(line)
    return lines
}

function cardSvg(title, card, accent)
{
    let y = 150
    let out = ''

    // Background
    out += `<defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1424"/><stop offset="1" stop-color="#2d2142"/></linearGradient>
        <pattern id="dots" width="48" height="48" patternUnits="userSpaceOnUse"><text x="24" y="30" font-size="22" text-anchor="middle" fill="#ffffff" fill-opacity="0.06" font-family="${FONT}">×</text></pattern>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#dots)"/>
    <rect x="0" y="0" width="16" height="${H}" fill="${accent}"/>`

    // Title (shrink long titles)
    const titleSize = title.length > 18 ? 76 : 96
    out += `<text x="80" y="${y}" font-family="${FONT}" font-weight="900" font-size="${titleSize}" fill="#ffffff">${esc(title)}</text>`
    y += 70

    // Tagline
    for(const line of wrap(card.tagline, 46))
    {
        out += `<text x="80" y="${y}" font-family="${FONT}" font-weight="400" font-size="44" fill="${accent}">${esc(line)}</text>`
        y += 56
    }
    y += 24

    // Stack chips
    let x = 80
    const chipH = 52
    for(const tech of card.stack)
    {
        const w = Math.round(tech.length * 17 + 44)
        if(x + w > W - 80)
        {
            x = 80
            y += chipH + 16
        }
        out += `<rect x="${x}" y="${y}" width="${w}" height="${chipH}" rx="26" fill="#ffffff" fill-opacity="0.1" stroke="${accent}" stroke-opacity="0.8" stroke-width="2"/>`
        out += `<text x="${x + w / 2}" y="${y + 35}" text-anchor="middle" font-family="${FONT}" font-weight="500" font-size="28" fill="#ffffff">${esc(tech)}</text>`
        x += w + 16
    }
    y += chipH + 56

    // Facts
    for(const fact of (card.why ? [ `Why: ${card.why}`, ...card.facts ] : card.facts))
    {
        const factLines = wrap(fact, 58)
        out += `<circle cx="92" cy="${y - 11}" r="7" fill="${accent}"/>`
        for(const line of factLines)
        {
            out += `<text x="116" y="${y}" font-family="${FONT}" font-weight="400" font-size="34" fill="#e9e2f5">${esc(line)}</text>`
            y += 46
        }
        y += 10
    }

    // Footer
    out += `<text x="${W - 60}" y="${H - 40}" text-anchor="end" font-family="${FONT}" font-weight="400" font-size="26" fill="#ffffff" fill-opacity="0.45">Ranjeet Harishchandre</text>`

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${out}</svg>`
}

async function write(dir, file, svg, mini)
{
    fs.mkdirSync(dir, { recursive: true })
    let img = sharp(Buffer.from(svg)).png()
    if(mini)
        img = sharp(Buffer.from(svg)).resize(W / 8, H / 8).png()
    await img.toFile(path.join(dir, file))
}

let i = 0
for(const project of projects)
{
    const accent = ACCENTS[i++ % ACCENTS.length]
    const svg = cardSvg(project.title, project.card, accent)
    for(const image of project.images)
        await write(path.join(root, 'static/projects/images'), image, svg, false)
    console.log('project', project.title)
}

for(const item of lab)
{
    const accent = ACCENTS[i++ % ACCENTS.length]
    const svg = cardSvg(item.title, item.card, accent)
    await write(path.join(root, 'static/lab/images'), item.image, svg, false)
    await write(path.join(root, 'static/lab/images'), item.imageMini, svg, true)
    console.log('lab', item.title)
}
