// Loading feedback shown in plain HTML, from the first paint until the intro is ready.
// It works before the 3D world exists, tells the visitor when the connection is slow,
// and offers a reload button instead of leaving a ring that never finishes.
const SLOW_AFTER = 10000
const RELOAD_AFTER = 30000

let root = null
let bar = null
let text = null
let reload = null
let progress = 0
let lastChange = 0
let timer = null
let finished = false

function find()
{
    if(root)
        return true
    root = document.querySelector('.js-boot')
    if(!root)
        return false
    bar = root.querySelector('.js-boot-bar')
    text = root.querySelector('.js-boot-text')
    reload = root.querySelector('.js-boot-reload')
    reload?.addEventListener('click', () => window.location.reload())
    return true
}

export const BootStatus = {
    start()
    {
        if(!find())
            return
        lastChange = performance.now()
        timer = window.setInterval(() =>
        {
            if(finished)
                return
            const stalled = performance.now() - lastChange
            if(stalled > RELOAD_AFTER)
            {
                text.textContent = 'This is taking long. A reload often fixes it.'
                reload.hidden = false
            }
            else if(stalled > SLOW_AFTER)
            {
                text.textContent = 'Slow connection, still loading…'
            }
        }, 1000)
    },

    // 0 to 1
    setProgress(value, label = null)
    {
        if(!find() || finished)
            return
        if(value > progress)
        {
            progress = value
            lastChange = performance.now()
            bar.style.transform = `scaleX(${progress})`
            text.textContent = label ?? `Loading the 3D résumé… ${Math.round(progress * 100)}%`
            reload.hidden = true
        }
    },

    done()
    {
        if(!find())
            return
        finished = true
        window.clearInterval(timer)
        root.classList.add('is-done')
        window.setTimeout(() => root.remove(), 800)
    },

    fail(error)
    {
        console.error('Game > Failed to start', error)
        if(!find())
            return
        finished = true
        window.clearInterval(timer)
        root.classList.add('is-failed')
        text.textContent = 'The game could not load. Check your connection and try again.'
        reload.hidden = false
    }
}
