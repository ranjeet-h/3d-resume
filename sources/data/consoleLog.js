import * as THREE from 'three/webgpu'

const text = `
╔═ Hi ══════════════════╗
║ Ranjeet Harishchandre — Senior Full Stack Engineer
║ React / Next.js / TypeScript, with Rust on the side.
╚═══════════════════════╝

╔═ Links ═══════════════╗
║ GitHub    ⇒ https://github.com/ranjeet-h
║ LinkedIn  ⇒ https://www.linkedin.com/in/ranjeet-harishchandre-8bab48151/
║ Mail      ⇒ ranjeetharishchandre@gmail.com
╚═══════════════════════╝

╔═ Debug ═══════════════╗
║ You can access the debug mode by adding #debug at the end of the URL and reloading.
║ Press [V] to toggle the free camera.
╚═══════════════════════╝

╔═ Credits ═════════════╗
║ This site is built on folio-2025 by Bruno Simon (MIT license).
║ https://github.com/brunosimon/folio-2025
║ https://bruno-simon.com/
║ Three.js (release: ${THREE.REVISION}) ⇒ https://threejs.org/
║ Music by Kounine (CC0) ⇒ https://linktr.ee/Kounine
║ Rapier (Physics) ⇒ https://rapier.rs/
║ Howler.js (Audio) ⇒ https://howlerjs.com/
╚═══════════════════════╝
`
let finalText = ''
let finalStyles = []
const stylesSet = {
    letter: 'color: #ffffff; font: 400 1em monospace;',
    pipe: 'color: #D66FFF; font: 400 1em monospace;',
}
let currentStyle = null
for(let i = 0; i < text.length; i++)
{
    const char = text[i]

    const style = char.match(/[╔║═╗╚╝╔╝]/) ? 'pipe' : 'letter'
    if(style !== currentStyle)
    {
        currentStyle = style
        finalText += '%c'

        finalStyles.push(stylesSet[currentStyle])
    }
    finalText += char
}

export default [finalText, ...finalStyles]