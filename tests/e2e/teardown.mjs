import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Playwright deletes its temporary Chrome profile when the browser closes cleanly.
// This is a safety net: remove only profile folders left behind during THIS run.
const startedAt = Date.now() - 30 * 60 * 1000 // run window, generous
export default async function globalTeardown()
{
    const tmp = os.tmpdir()
    let removed = 0
    for(const name of fs.readdirSync(tmp))
    {
        if(!/^playwright_(chromiumdev|chrome)_profile-/.test(name)) continue
        const full = path.join(tmp, name)
        try
        {
            if(fs.statSync(full).mtimeMs >= startedAt)
            {
                fs.rmSync(full, { recursive: true, force: true })
                removed++
            }
        }
        catch {}
    }
    if(removed) console.log(`[teardown] removed ${removed} leftover Chrome profile folder(s)`)
}
