import * as THREE from 'three/webgpu'
import { createGlyphTextGeometry } from '../utilities/glyphText.js'

const material = (hex, options = {}) => new THREE.MeshLambertNodeMaterial({ color: hex, ...options })

const MATERIALS = {
    paper: material('#fff7e8'),
    ink: material('#2a1f45'),
    red: material('#e5484d'),
    blue: material('#2f9bff'),
    deepBlue: material('#1d5fb8'),
    green: material('#1fb87a'),
    gold: material('#f2b632'),
    purple: material('#8a3ff0'),
    pink: material('#ff5c9a'),
    white: material('#ffffff'),
    glass: material('#bfe9ff', { transparent: true, opacity: 0.5 }),
}

const add = (parent, geometry, mat, x = 0, y = 0, z = 0) =>
{
    const mesh = new THREE.Mesh(geometry, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
}

const label = (parent, text, mat, { height = 0.3, depth = 0.06, x = 0, y = 0, z = 0 } = {}) =>
{
    const mesh = add(parent, createGlyphTextGeometry(text, { height, depth, gap: 0.03 }), mat, x, y, z)
    return mesh
}

// Resume PDF: a page with a folded corner, text lines and "PDF"
const buildPdf = () =>
{
    const group = new THREE.Group()
    add(group, new THREE.BoxGeometry(1.05, 1.4, 0.1), MATERIALS.paper, 0, 0.8, 0)
    add(group, new THREE.BoxGeometry(1.1, 0.34, 0.12), MATERIALS.red, 0, 0.55, 0.01)
    label(group, 'PDF', MATERIALS.white, { height: 0.24, depth: 0.05, x: 0, y: 0.43, z: 0.09 })
    for(const [ y, w ] of [ [ 1.2, 0.7 ], [ 1.05, 0.8 ], [ 0.9, 0.55 ] ])
        add(group, new THREE.BoxGeometry(w, 0.07, 0.04), MATERIALS.ink, (w - 0.8) / 2 - 0.05, y, 0.07)
    const corner = add(group, new THREE.BoxGeometry(0.26, 0.26, 0.12), MATERIALS.gold, 0.4, 1.38, 0.02)
    corner.rotation.z = Math.PI / 4
    return group
}

// Resume page: a browser window with lines
const buildPage = () =>
{
    const group = new THREE.Group()
    add(group, new THREE.BoxGeometry(1.5, 1.1, 0.12), MATERIALS.deepBlue, 0, 0.75, 0)
    add(group, new THREE.BoxGeometry(1.34, 0.8, 0.06), MATERIALS.paper, 0, 0.67, 0.07)
    for(const [ x, mat ] of [ [ -0.6, MATERIALS.red ], [ -0.47, MATERIALS.gold ], [ -0.34, MATERIALS.green ] ])
        add(group, new THREE.SphereGeometry(0.045, 8, 6), mat, x, 1.18, 0.1)
    for(const [ y, w ] of [ [ 0.95, 1.0 ], [ 0.78, 0.8 ], [ 0.61, 0.9 ], [ 0.44, 0.6 ] ])
        add(group, new THREE.BoxGeometry(w, 0.07, 0.03), MATERIALS.ink, (w - 1.0) / 2 - 0.1, y, 0.12)
    return group
}

// Portfolio: a globe
const buildGlobe = () =>
{
    const group = new THREE.Group()
    add(group, new THREE.CylinderGeometry(0.4, 0.5, 0.14, 18), MATERIALS.ink, 0, 0.07, 0)
    const globe = new THREE.Group()
    globe.position.y = 0.95
    group.add(globe)
    add(globe, new THREE.SphereGeometry(0.62, 22, 16), MATERIALS.blue, 0, 0, 0)
    for(const rotation of [ 0, Math.PI / 3, Math.PI * 2 / 3 ])
    {
        const ring = add(globe, new THREE.TorusGeometry(0.64, 0.025, 6, 30), MATERIALS.white, 0, 0, 0)
        ring.rotation.y = rotation
    }
    const equator = add(globe, new THREE.TorusGeometry(0.64, 0.025, 6, 30), MATERIALS.white, 0, 0, 0)
    equator.rotation.x = Math.PI / 2
    group.userData.spin = globe
    return group
}

// Narrator paper: a book with headphones
const buildPaper = () =>
{
    const group = new THREE.Group()
    for(const side of [ -1, 1 ])
    {
        const page = add(group, new THREE.BoxGeometry(0.75, 0.07, 1.0), MATERIALS.paper, side * 0.4, 0.42, 0)
        page.rotation.z = side * -0.2
        const cover = add(group, new THREE.BoxGeometry(0.8, 0.05, 1.05), MATERIALS.purple, side * 0.42, 0.35, 0)
        cover.rotation.z = side * -0.2
    }
    const band = add(group, new THREE.TorusGeometry(0.5, 0.06, 8, 24, Math.PI), MATERIALS.ink, 0, 0.85, 0)
    for(const side of [ -1, 1 ])
        add(group, new THREE.CylinderGeometry(0.17, 0.17, 0.14, 14), MATERIALS.red, side * 0.5, 0.85, 0).rotation.z = Math.PI / 2
    void band
    return group
}

// Hire-me booth: a kiosk with an awning and a screen (canvas)
const buildBooth = () =>
{
    const group = new THREE.Group()
    add(group, new THREE.BoxGeometry(1.7, 1.2, 1.1), MATERIALS.ink, 0, 0.6, 0)
    add(group, new THREE.BoxGeometry(1.5, 1.7, 0.9), MATERIALS.purple, 0, 1.2, -0.05)
    const awning = add(group, new THREE.BoxGeometry(2.0, 0.14, 1.5), MATERIALS.pink, 0, 2.25, 0.2)
    awning.rotation.x = 0.18

    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 360
    const c = canvas.getContext('2d')
    const draw = () =>
    {
        c.fillStyle = '#1d1721'
        c.fillRect(0, 0, 512, 360)
        c.fillStyle = '#ff5c9a'
        c.fillRect(0, 0, 512, 14)
        c.textAlign = 'center'
        c.fillStyle = '#ffffff'
        c.font = '700 96px "Pally-Bold", "Nunito", sans-serif'
        c.fillText('HIRE ME', 256, 140)
        c.fillStyle = '#ffd35a'
        c.font = '700 44px "Pally-Bold", "Nunito", sans-serif'
        c.fillText('Frontend Engineer', 256, 214)
        c.fillStyle = 'rgba(255,255,255,0.8)'
        c.font = '500 36px "Pally-Medium", "Nunito", sans-serif'
        c.fillText('Press interact for contact', 256, 290)
        texture.needsUpdate = true
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    draw()
    if(document.fonts && document.fonts.load)
        Promise.all([ document.fonts.load('700 40px "Pally-Bold"'), document.fonts.load('500 40px "Pally-Medium"') ]).then(draw).catch(() => {})

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.91), new THREE.MeshBasicNodeMaterial({ map: texture, toneMapped: false }))
    screen.position.set(0, 1.4, 0.41)
    group.add(screen)
    return group
}

const BUILDERS = { pdf: buildPdf, page: buildPage, globe: buildGlobe, paper: buildPaper, booth: buildBooth }

export function buildSocialIcon(kind)
{
    const builder = BUILDERS[kind]
    return builder ? builder() : null
}
