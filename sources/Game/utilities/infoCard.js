// Shared card drawing for the in-world info boards (career job boards, sign boards).
// A card is: title, subtitle, meta line, bullets and chips, on a dark rounded panel with an accent stripe.

export function roundedRect(c, x, y, w, h, r)
{
    c.beginPath()
    c.moveTo(x + r, y)
    c.arcTo(x + w, y, x + w, y + h, r)
    c.arcTo(x + w, y + h, x, y + h, r)
    c.arcTo(x, y + h, x, y, r)
    c.arcTo(x, y, x + w, y, r)
    c.closePath()
}

export function wrapText(c, text, maxWidth)
{
    const words = String(text).trim().split(/\s+/)
    const lines = []
    let line = ''

    for(const word of words)
    {
        const test = line ? `${line} ${word}` : word
        if(c.measureText(test).width > maxWidth && line)
        {
            lines.push(line)
            line = word
        }
        else
            line = test
    }
    if(line)
        lines.push(line)

    return lines
}

function fitText(c, text, maxWidth, fontFamily, weight, initialSize, minimumSize = 22)
{
    let size = initialSize
    c.font = `${weight} ${size}px ${fontFamily}`
    while(c.measureText(text).width > maxWidth && size > minimumSize)
    {
        size -= 2
        c.font = `${weight} ${size}px ${fontFamily}`
    }
    return size
}

/**
 * @param c 2D context
 * @param W canvas width in px
 * @param H canvas height in px
 * @param content { title, subtitle, meta, bullets, chips, accent }
 * @param options { panel: draw the rounded panel (default true), page, total: page dots }
 */
export function drawInfoCard(c, W, H, content, { panel = true, page = 0, total = 1 } = {})
{
    const { title, subtitle, meta, bullets = [], chips = [], accent } = content
    const pad = 44

    c.clearRect(0, 0, W, H)

    if(panel)
    {
        roundedRect(c, 6, 6, W - 12, H - 12, 36)
        c.fillStyle = '#1d1721'
        c.fill()
        c.lineWidth = 6
        c.strokeStyle = accent
        c.stroke()

        c.save()
        roundedRect(c, 6, 6, W - 12, H - 12, 36)
        c.clip()
        c.fillStyle = accent
        c.fillRect(6, 6, 20, H - 12)
        c.restore()
    }
    else
    {
        c.fillStyle = '#1d1721'
        c.fillRect(0, 0, W, H)
        c.fillStyle = accent
        c.fillRect(0, 0, 20, H)
    }

    const left = pad + 22
    const maxWidth = W - left - pad
    let y = pad + 56

    c.textBaseline = 'alphabetic'
    c.textAlign = 'left'

    c.fillStyle = '#ffffff'
    fitText(c, title, maxWidth, '"Pally-Bold", "Nunito", sans-serif', 700, 62)
    c.fillText(title, left, y)

    y += 50
    c.fillStyle = accent
    fitText(c, subtitle, maxWidth, '"Pally-Bold", "Nunito", sans-serif', 700, 42)
    c.fillText(subtitle, left, y)

    if(meta && bullets.length)
    {
        y += 42
        c.fillStyle = 'rgba(255, 255, 255, 0.6)'
        c.font = '500 34px "Pally-Medium", "Nunito", sans-serif'
        c.fillText(meta, left, y)
    }
    else if(meta)
    {
        // Card without bullets (education): show the line big, in the middle
        c.fillStyle = '#ffffff'
        c.font = '700 84px "Pally-Bold", "Nunito", sans-serif'
        c.fillText(meta, left, y + 120)
    }

    y += 30

    // Where the chips start (they are drawn at the bottom, a second row when they don't fit)
    let chipsTop = H - pad
    if(chips.length)
    {
        c.font = '700 30px "Pally-Bold", "Nunito", sans-serif'
        const chipWidths = chips.map(chip => c.measureText(chip).width + 36)
        const chipsTotal = chipWidths.reduce((a, b) => a + b + 12, -12)
        chipsTop = H - pad - 50 - (chipsTotal > maxWidth ? 62 : 0)
    }

    // Bullets: shrink the font until everything fits above the chips (long project descriptions)
    const layoutBullets = (size, draw) =>
    {
        const lineGap = Math.round(size * 1.15)
        const itemGap = Math.round(size * 1.3)
        let by = y
        c.font = `500 ${size}px "Pally-Medium", "Nunito", sans-serif`
        for(const bullet of bullets)
        {
            const lines = wrapText(c, bullet, maxWidth - 36)
            by += itemGap

            if(draw)
            {
                c.fillStyle = accent
                c.beginPath()
                c.arc(left + 8, by - size * 0.32, 6, 0, Math.PI * 2)
                c.fill()

                c.fillStyle = '#f4ecff'
                lines.forEach((line, i) => c.fillText(line, left + 36, by + i * lineGap))
            }
            by += (lines.length - 1) * lineGap
        }
        return by
    }

    let size = 38
    while(size > 26 && layoutBullets(size, false) > chipsTop - 16)
        size -= 2
    layoutBullets(size, true)

    // Chips at the bottom (a second row when they don't fit)
    if(chips.length)
    {
        c.font = '700 30px "Pally-Bold", "Nunito", sans-serif'
        const chipHeight = 50
        const gap = 12
        let x = left
        let rowY = H - pad - chipHeight

        const widths = chips.map(chip => c.measureText(chip).width + 36)
        const total = widths.reduce((a, b) => a + b + gap, -gap)
        if(total > maxWidth)
            rowY -= chipHeight + gap

        chips.forEach((chip, i) =>
        {
            if(x + widths[i] > left + maxWidth)
            {
                x = left
                rowY += chipHeight + gap
            }

            roundedRect(c, x, rowY, widths[i], chipHeight, 25)
            c.fillStyle = 'rgba(255, 255, 255, 0.12)'
            c.fill()

            c.fillStyle = '#ffffff'
            c.fillText(chip, x + 18, rowY + 35)
            x += widths[i] + gap
        })
    }

    // Page dots (top right)
    if(total > 1)
    {
        const radius = 9
        const gap = 14
        const width = total * radius * 2 + (total - 1) * gap
        let x = W - pad - width + radius
        for(let i = 0; i < total; i++)
        {
            c.beginPath()
            c.arc(x, pad + 18, radius, 0, Math.PI * 2)
            c.fillStyle = i === page ? accent : 'rgba(255, 255, 255, 0.25)'
            c.fill()
            x += radius * 2 + gap
        }
    }
}
