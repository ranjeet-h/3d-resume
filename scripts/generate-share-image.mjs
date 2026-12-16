// Share image (1200x630) for link previews. Generated now, but no og:image tag points at it until there is a domain
// (og:image needs an absolute URL). Run: node scripts/generate-share-image.mjs
import sharp from 'sharp'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1a4a"/><stop offset="1" stop-color="#1d1721"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/>
<g opacity="0.35" fill="#a35cff">${Array.from({ length: 6 }, (_, row) => Array.from({ length: 12 }, (_, col) => `<text x="${60 + col * 100 + (row % 2) * 50}" y="${70 + row * 105}" font-size="30" font-family="sans-serif">×</text>`).join('')).join('')}</g>
<ellipse cx="950" cy="520" rx="210" ry="80" fill="#ff8039" opacity="0.9"/>
<rect x="870" y="450" width="160" height="70" rx="22" fill="#e0373b"/><rect x="895" y="430" width="90" height="40" rx="14" fill="#2a1f45"/>
<circle cx="900" cy="530" r="22" fill="#1d1721"/><circle cx="1000" cy="530" r="22" fill="#1d1721"/>
<text x="70" y="250" font-size="104" font-weight="900" font-family="Nunito, Arial Black, sans-serif" fill="#ffffff">Ranjeet</text>
<text x="70" y="350" font-size="104" font-weight="900" font-family="Nunito, Arial Black, sans-serif" fill="#ffffff">Harishchandre</text>
<text x="74" y="430" font-size="42" font-weight="700" font-family="Nunito, Arial, sans-serif" fill="#ffd35a">Senior Full Stack Engineer</text>
<text x="74" y="490" font-size="30" font-family="Nunito, Arial, sans-serif" fill="#d9cdf0">A drivable 3D resume. Take the wheel.</text>
</svg>`
await sharp(Buffer.from(svg)).png().toFile(new URL('../static/share.png', import.meta.url).pathname)
console.log('static/share.png written')
