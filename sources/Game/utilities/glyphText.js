import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import glyphData from '../../data/letterGlyphs.json'

// Cap height of the font in glyph units, used to scale text to a wanted world height
let capHeight = 0
for(const [ type, ...v ] of glyphData.glyphs.H.commands)
{
    for(let i = 1; i < v.length; i += 2)
        capHeight = Math.max(capHeight, v[i])
}

const toShapes = (commands) =>
{
    const path = new THREE.ShapePath()
    for(const [ type, ...v ] of commands)
    {
        if(type === 'M') path.moveTo(v[0], v[1])
        else if(type === 'L') path.lineTo(v[0], v[1])
        else if(type === 'Q') path.quadraticCurveTo(v[0], v[1], v[2], v[3])
        else if(type === 'C') path.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5])
    }
    return path.toShapes()
}

/**
 * Extruded 3D text built from the Nunito Black outlines (SIL OFL) in data/letterGlyphs.json.
 * Supports A-Z, 0-9 and + . %. The text is centered on x, sits on y = 0, and is centered on z.
 * Its front faces +z.
 */
export function createGlyphTextGeometry(text, { height = 1.5, depth = 0.4, gap = 0.06 } = {})
{
    const scale = height / capHeight
    const geometries = []
    let cursor = 0

    for(const char of text.toUpperCase())
    {
        const glyph = glyphData.glyphs[char]

        // Unknown character or space: just advance
        if(!glyph || !glyph.commands.length)
        {
            cursor += (glyph ? glyph.advance : glyphData.unitsPerEm * 0.3) * scale
            continue
        }

        const geometry = new THREE.ExtrudeGeometry(toShapes(glyph.commands), { depth: depth / scale, bevelEnabled: false, curveSegments: 6 })
        geometry.scale(scale, scale, scale)
        geometry.translate(cursor, 0, 0)
        geometries.push(geometry)

        cursor += glyph.advance * scale + gap
    }

    const merged = mergeGeometries(geometries)

    // Center on x and z, keep the baseline on y = 0
    merged.computeBoundingBox()
    const box = merged.boundingBox
    merged.translate(- (box.min.x + box.max.x) / 2, 0, - (box.min.z + box.max.z) / 2)

    for(const geometry of geometries)
        geometry.dispose()

    return merged
}
