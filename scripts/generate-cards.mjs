// Builds illustrated project and lab posters from the `card` fields in sources/data.
import sharp from 'sharp'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import projects from '../sources/data/projects.js'
import lab from '../sources/data/lab.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const W = 1280
const H = 720
const FONT = 'Arial, Helvetica, sans-serif'
const PROJECT_ACCENTS = [ '#ffad49', '#6ca9ff', '#bc84ff', '#ff8e77', '#81dbb3' ]
const LAB_ACCENTS = [ '#39d3d0', '#ffd166', '#73b7ff', '#85e6a4', '#ff91bd', '#c1a3ff', '#ffab5a', '#72dfd4' ]

const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function wrap(text, maxChars)
{
    const lines = []
    let line = ''
    for(const word of String(text).split(/\s+/))
    {
        const next = line ? `${line} ${word}` : word
        if(next.length > maxChars && line)
        {
            lines.push(line)
            line = word
        }
        else
            line = next
    }
    if(line) lines.push(line)
    return lines
}

function icon(title, kind, accent)
{
    const key = title.toLowerCase()
    const common = `fill="none" stroke="${accent}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"`
    const mark = key.includes('narrator')
        ? `<path ${common} d="M-125 45v-45a125 125 0 0 1 250 0v45M-125 35h40v90h-40zM85 35h40v90H85z"/><path ${common} d="M-40-8h20l20-32 28 74 20-42h32"/>`
        : key.includes('musuma')
            ? `<path ${common} d="M-125-75 0-130 125-75 0-20zM-125-75v150L0 130V-20M125-75v150L0 130"/><path ${common} d="M-65 5h40m-40 35h80"/>`
            : key.includes('provenance')
                ? `<path ${common} d="M-95-110h150l45 45v175H-95zM55-110v55h45M-55 0h110M-55 42h80"/><path ${common} d="m40 75 24 24 52-58"/>`
                : key.includes('cloudraid')
                    ? `<path ${common} d="M-100 55h190a62 62 0 0 0-12-124 90 90 0 0 0-165-2 65 65 0 0 0-13 126z"/><path ${common} d="M-70 100h140M-40 130h80"/>`
                    : key.includes('litlens')
                        ? `<path ${common} d="M-85-115h150l40 40v195H-85zM65-115v55h40M-45 0h80M-45 42h62"/><circle ${common} cx="35" cy="65" r="48"/><path ${common} d="m70 100 46 46"/>`
                        : key.includes('gid-128')
                            ? `<path ${common} d="M-100-90h175l45 45v135H-100zM75-90v52h45M-55-10h100M-55 35h65"/><circle ${common} cx="48" cy="58" r="13"/><path ${common} d="m75 58 38 38m-18-18 20-20"/>`
                            : key.includes('lipic')
                                ? `<path ${common} d="M-120-85h240v155H-10l-64 52V70h-46z"/><text x="0" y="25" text-anchor="middle" fill="${accent}" font-family="${FONT}" font-size="86" font-weight="800">अ</text>`
                                : key.includes('ag-grid')
                                    ? `<rect ${common} x="-115" y="-105" width="230" height="210" rx="14"/><path ${common} d="M-40-105v210M40-105v210M-115-35h230M-115 35h230"/><path fill="${accent}" d="m15-85-45 87h42l-25 77 67-101H12z"/>`
                                    : key.includes('icon-data')
                                        ? `<circle ${common} cx="-65" cy="-60" r="38"/><path ${common} d="M0-100h95v75H0zM-105 20h82v82h-82zM20 10h85v45H20zM20 70h85v35H20z"/>`
                                        : key.includes('excalidraw')
                                            ? `<path ${common} d="m-110 65 48-145 80-35 92 55-55 133-80 45z"/><path ${common} d="m-62-80 117 100m-160 45 158-108m-78 181 107-88"/>`
                                            : key.includes('extension')
                                                ? `<rect ${common} x="-110" y="-100" width="85" height="85" rx="15"/><rect ${common} x="25" y="-100" width="85" height="85" rx="15"/><rect ${common} x="-110" y="25" width="85" height="85" rx="15"/><rect ${common} x="25" y="25" width="85" height="85" rx="15"/><path ${common} d="M-25-58h50M-25 68h50M-68-15v40M68-15v40"/>`
                                                : key.includes('lan chat')
                                                    ? `<path ${common} d="M-115-85h230v145H5l-60 55v-55h-60zM-70-20h140M-70 15h95"/><circle fill="${accent}" cx="85" cy="82" r="30"/>`
                                                    : key.includes('roho')
                                                        ? `<path ${common} d="M-105-45h115v90h-115zM5-95h110v90H5zM5 5h110v90H5z"/><path ${common} d="M10 0h45m0-50v100"/><circle fill="${accent}" cx="-50" cy="0" r="14"/>`
                                                        : `<circle ${common} cx="0" cy="0" r="100"/><path ${common} d="M-55 0h110M0-55v110"/>`
    return `<g transform="translate(985 360)"><circle r="226" fill="${accent}" fill-opacity=".10"/><circle r="184" fill="#101725" stroke="${accent}" stroke-width="3"/><circle r="157" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="5 14" opacity=".65"/><g>${mark}</g></g>`
}

function cardSvg(title, card, accent, kind)
{
    const project = kind === 'project'
    const titleLines = wrap(title, 18)
    const titleSize = titleLines.length > 1 ? 60 : title.length > 14 ? 68 : 82
    let y = 156
    const out = []
    out.push(`<defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${project ? '#231626' : '#101b2a'}"/><stop offset="1" stop-color="${project ? '#432a38' : '#183343'}"/></linearGradient>
        <pattern id="grid" width="52" height="52" patternUnits="userSpaceOnUse"><path d="M52 0H0V52" fill="none" stroke="${accent}" stroke-opacity=".09" stroke-width="2"/></pattern>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#grid)"/>
    <rect x="0" y="0" width="22" height="${H}" fill="${accent}"/>
    <rect x="60" y="32" width="255" height="36" rx="18" fill="${accent}"/>
    <text x="188" y="57" text-anchor="middle" font-family="${FONT}" font-size="17" font-weight="800" letter-spacing="3" fill="#111520">${project ? 'FEATURED PROJECT' : 'OPEN-SOURCE TOOL'}</text>`)
    for(const line of titleLines)
    {
        out.push(`<text x="70" y="${y}" font-family="${FONT}" font-weight="900" font-size="${titleSize}" fill="#ffffff">${esc(line)}</text>`)
        y += titleSize + 8
    }
    y += 8

    const taglineLines = wrap(card.tagline, 34).slice(0, 2)
    for(const line of taglineLines)
    {
        out.push(`<text x="72" y="${y}" font-family="${FONT}" font-weight="700" font-size="36" fill="${accent}">${esc(line)}</text>`)
        y += 44
    }
    y += 30

    // Tech chips are deliberately few and large enough to read at the board's viewing distance.
    let x = 72
    let rowHeight = 38
    for(const tech of card.stack.slice(0, 5))
    {
        const lines = wrap(tech, 22)
        const width = Math.min(300, Math.max(116, Math.max(...lines.map(line => line.length)) * 11 + 42))
        const height = lines.length > 1 ? 54 : 38
        if(x + width > 740)
        {
            y += rowHeight + 12
            x = 72
            rowHeight = 38
        }
        out.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="#ffffff" fill-opacity=".08" stroke="${accent}" stroke-opacity=".75" stroke-width="2"/>`)
        lines.forEach((line, i) => out.push(`<text x="${x + width / 2}" y="${y + 24 + i * 20}" text-anchor="middle" font-family="${FONT}" font-size="17" font-weight="700" fill="#ffffff">${esc(line)}</text>`))
        x += width + 12
        rowHeight = Math.max(rowHeight, height)
    }
    y += rowHeight + 42

    const facts = card.why ? [ card.why, ...card.facts ] : card.facts
    for(const fact of facts.slice(0, 3))
    {
        const lines = wrap(fact, 39).slice(0, 2)
        out.push(`<circle cx="83" cy="${y - 9}" r="7" fill="${accent}"/>`)
        for(const line of lines)
        {
            out.push(`<text x="105" y="${y}" font-family="${FONT}" font-size="25" font-weight="600" fill="#f5f2fa">${esc(line)}</text>`)
            y += 32
        }
        y += 6
    }

    out.push(icon(title, kind, accent))
    out.push(`<text x="70" y="680" font-family="${FONT}" font-size="19" font-weight="700" letter-spacing="2" fill="${accent}">${project ? 'SELECT ON THE PAVEMENT' : 'BUILT IN PUBLIC'}</text>`)
    out.push(`<text x="1210" y="680" text-anchor="end" font-family="${FONT}" font-size="18" fill="#ffffff" fill-opacity=".62">Ranjeet Harishchandre</text>`)
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${out.join('')}</svg>`
}

async function write(dir, file, svg, mini = false)
{
    fs.mkdirSync(dir, { recursive: true })
    let img = sharp(Buffer.from(svg)).png()
    if(mini) img = img.resize(W / 8, H / 8)
    await img.toFile(path.join(dir, file))
}

for(let i = 0; i < projects.length; i++)
{
    const project = projects[i]
    const svg = cardSvg(project.title, project.card, PROJECT_ACCENTS[i % PROJECT_ACCENTS.length], 'project')
    for(const image of project.images)
        await write(path.join(root, 'static/projects/images'), image, svg)
}

for(let i = 0; i < lab.length; i++)
{
    const item = lab[i]
    const svg = cardSvg(item.title, item.card, LAB_ACCENTS[i % LAB_ACCENTS.length], 'lab')
    await write(path.join(root, 'static/lab/images'), item.image, svg)
    await write(path.join(root, 'static/lab/images'), item.imageMini, svg, true)
}
