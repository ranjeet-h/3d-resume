// Copies the latest resume PDF into static/resume/ so the download link never goes stale.
// Build it first with ~/Documents/Personal/resume-editor-python/build_resume.py, or point RESUME_PDF at any PDF:
//   RESUME_PDF=/path/to/resume.pdf npm run resume-pdf
// The PDF is the only place the phone number may appear. Nothing else in the repo carries it.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = process.env.RESUME_PDF ?? path.join(os.homedir(), 'Documents/Personal/resume-editor-python/Ranjeet_Harishchandre_Resume_2026_Final_ATS.pdf')
const target = path.join(root, 'static/resume/Ranjeet-Harishchandre-Resume.pdf')

if(!fs.existsSync(source))
{
    console.error(`Resume PDF not found: ${source}\nSet RESUME_PDF=/path/to/resume.pdf`)
    process.exit(1)
}

fs.mkdirSync(path.dirname(target), { recursive: true })
fs.copyFileSync(source, target)
console.log(`Copied ${path.basename(source)} -> static/resume/Ranjeet-Harishchandre-Resume.pdf (${(fs.statSync(target).size / 1024).toFixed(1)} KB)`)
