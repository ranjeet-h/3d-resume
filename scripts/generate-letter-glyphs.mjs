// Generates sources/data/letterGlyphs.json: A–Z, 0–9 and a few symbols (+ . ~ %) outlines of Nunito Black (SIL Open Font License 1.1),
// used by LandingArea to build the 3D name letters. Run with `npm run glyphs`.
import opentype from 'opentype.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const buffer = fs.readFileSync(path.join(root, 'node_modules/@fontsource/nunito/files/nunito-latin-900-normal.woff'))
const font = opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength))

const round = (n) => Math.round(n * 10) / 10
const glyphs = {}

for(const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+.%')
{
    const glyph = font.charToGlyph(char)
    // y is flipped by opentype.js (screen space), we flip it back so y points up
    const commands = glyph.getPath(0, 0, font.unitsPerEm).commands.map((c) =>
    {
        switch(c.type)
        {
            case 'M': case 'L': return [ c.type, round(c.x), round(-c.y) ]
            case 'Q': return [ 'Q', round(c.x1), round(-c.y1), round(c.x), round(-c.y) ]
            case 'C': return [ 'C', round(c.x1), round(-c.y1), round(c.x2), round(-c.y2), round(c.x), round(-c.y) ]
            case 'Z': return [ 'Z' ]
        }
    })
    glyphs[char] = { advance: glyph.advanceWidth, commands }
}

const out = {
    license: 'Outlines derived from Nunito Black, Copyright 2014 The Nunito Project Authors, SIL Open Font License 1.1 (https://openfontlicense.org)',
    unitsPerEm: font.unitsPerEm,
    glyphs
}
fs.writeFileSync(path.join(root, 'sources/data/letterGlyphs.json'), JSON.stringify(out))
console.log('wrote letterGlyphs.json', Object.keys(glyphs).length, 'glyphs')
