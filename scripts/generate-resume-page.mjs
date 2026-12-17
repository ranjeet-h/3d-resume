// Builds static/resume/index.html: the fast, plain-HTML version of the resume ("Skip the game").
// It is generated from the same data files as the 3D world (sources/data/*.js), so the two never disagree.
// Run with `npm run resume-page`. No phone number here by design: it is only inside the downloadable PDF.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const load = async(name) => import(pathToFileURL(path.join(root, 'sources/data', name)).href)

const { default: boards } = await load('boards.js')
const { default: career, details } = await load('career.js')
const { default: projects } = await load('projects.js')
const { default: lab } = await load('lab.js')
const { default: social } = await load('social.js')
const { stats } = await load('facts.js')

const board = (id) => boards.find(b => b.id === id)
const projectKey = (title) => title.toLowerCase().replace(/\s*\(private\)$/, '')
const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const list = (items) => items.length ? `<ul>${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>` : ''
const chips = (items) => items.length ? `<p class="chips">${items.map(item => `<span>${escape(item)}</span>`).join('')}</p>` : ''
const link = (url, label) => `<a href="${escape(url)}" rel="noopener">${escape(label ?? url.replace(/^https?:\/\//, '').replace(/^mailto:/, ''))}</a>`

const email = social.find(item => item.name === 'Mail').url.replace('mailto:', '')
const github = social.find(item => item.name === 'GitHub').url
const linkedin = social.find(item => item.name === 'LinkedIn').url
const pdf = './Ranjeet-Harishchandre-Resume.pdf'

// Cards for a board: one article per page
const cards = (id, seenTitles, { linkFromMeta = true } = {}) => board(id).pages.filter(page => !seenTitles.has(projectKey(page.title))).map(page =>
{
    seenTitles.add(projectKey(page.title))
    const meta = page.meta ?? ''
    const repoUrl = /^(github\.com|zenodo\.org)\//.test(meta) ? `https://${meta}` : null
    const repo = linkFromMeta && repoUrl ? link(repoUrl, meta) : (meta ? `<span class="meta">${escape(meta)}</span>` : '')
    const extraLinks = (page.links ?? []).map(item => link(item.url, item.label)).join(' · ')
    const links = [ repo, extraLinks ].filter(Boolean).join(' · ')
    return `<article><h3>${escape(page.title)}</h3><p class="sub">${escape(page.subtitle)}</p>${links ? `<p>${links}</p>` : ''}${list(page.bullets)}${chips(page.chips ?? [])}</article>`
}).join('\n')

const about = board('about').pages[0]
const summary = 'Senior Full Stack Engineer with 5.5 years of experience building production web applications with React, Next.js and TypeScript. Redesigned a recruiting application form used by 1M+ people every week and currently builds frontend features for a HIPAA-compliant healthcare platform. Strong in component architecture, performance, accessibility (WCAG), APIs and AI-enabled product features. Full-stack experience includes Node.js, FastAPI and MongoDB, with open-source systems work in Rust.'

const jobs = Object.entries(career).reverse().map(([ key, job ]) =>
{
    const detail = details[key]
    return `<article><h3>${escape(job.role)}, ${escape(job.company)}</h3><p class="sub">${escape(detail.dates)} · ${escape(detail.location)}</p>${list(detail.bullets)}${chips(detail.tech)}</article>`
}).join('\n')

const seenProjectTitles = new Set()
// Preserve dedicated Research and Open-source lab sections before broader collections.
const research = cards('research', seenProjectTitles)
const labTools = lab.filter(tool => !seenProjectTitles.has(projectKey(tool.title))).map(tool =>
{
    seenProjectTitles.add(projectKey(tool.title))
    const url = tool.url ? link(tool.url) : ''
    return `<article><h3>${escape(tool.title)}</h3><p class="sub">${escape(tool.card.tagline)}</p>${url ? `<p>${url}</p>` : ''}${list(tool.card.facts)}${chips(tool.card.stack)}</article>`
}).join('\n')

// Keep Narrator in Research while the other featured work leads the project list.
const featured = projects.filter(project => project.title !== 'Narrator').map(project =>
{
    seenProjectTitles.add(projectKey(project.title))
    const url = project.url ? link(project.url) : '<span class="meta">Private repository</span>'
    return `<article><h3>${escape(project.title)}</h3><p class="sub">${escape(project.card.tagline)}</p><p>${url}</p>${list(project.card.facts)}${chips(project.card.stack)}</article>`
}).join('\n')

const apps = cards('apps', seenProjectTitles)
const moreWork = cards('moreWork', seenProjectTitles)
const sideProjects = cards('sideProjects', seenProjectTitles)

const skillCards = board('skills').pages.map(page => `<article><h3>${escape(page.title)}</h3>${list(page.bullets)}</article>`).join('\n')
const education = board('education').pages.map(page => `<article><h3>${escape(page.title)}</h3><p class="sub">${escape(page.subtitle)}</p><p>${escape(page.meta)}</p></article>`).join('\n')
const numbers = stats.map(stat => `<li><strong>${escape(stat.value)}</strong> ${escape(stat.label)} <span class="meta">(${escape(stat.source)})</span></li>`).join('')
const section = (id, title, content, hasContent = true) => hasContent && content.trim()
    ? `<section aria-labelledby="${id}"><h2 id="${id}">${title}</h2>${content}</section>`
    : ''

const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Ranjeet Harishchandre',
    jobTitle: 'Senior Full Stack Engineer',
    email,
    url: 'https://github.com/ranjeet-h',
    sameAs: [ github, linkedin ],
    worksFor: { '@type': 'Organization', name: 'Reveal HealthTech' },
    alumniOf: [ 'P.V.P. College, University of Pune', 'Deolali College, University of Pune' ].map(name => ({ '@type': 'CollegeOrUniversity', name })),
    knowsAbout: [ 'React', 'Next.js', 'TypeScript', 'JavaScript', 'Node.js', 'Rust', 'Web accessibility', 'Web performance' ],
}

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Ranjeet Harishchandre, Senior Full Stack Engineer: resume</title>
<meta property="og:title" content="Ranjeet Harishchandre, Senior Full Stack Engineer">
<meta property="og:type" content="profile">
<meta property="og:url" content="https://ranjeet-h.github.io/3d-resume/resume/">
<meta property="og:image" content="https://ranjeet-h.github.io/3d-resume/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="description" content="Resume of Ranjeet Harishchandre, Senior Full Stack Engineer. 5.5 years with React, Next.js and TypeScript. Plain-text version of the 3D resume.">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="../favicons/favicon.svg" type="image/svg+xml">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<style>
:root { color-scheme: light; --ink: #1d1721; --muted: #5a5060; --accent: #6a2fd0; --line: #e4ddea; --bg: #ffffff; --panel: #f7f3fb }
* { box-sizing: border-box }
body { margin: 0; font: 17px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--ink); background: var(--bg) }
a { color: var(--accent); text-underline-offset: 2px }
a:focus-visible, button:focus-visible { outline: 3px solid #ff8039; outline-offset: 2px; border-radius: 4px }
.skip { position: absolute; left: -999px; top: 0; background: #fff; padding: .6rem 1rem; z-index: 5 }
.skip:focus { left: 0 }
header, main, footer { max-width: 56rem; margin: 0 auto; padding: 0 1.25rem }
header { padding-top: 2.5rem }
h1 { font-size: clamp(2rem, 6vw, 3rem); line-height: 1.1; margin: 0 }
.role { color: var(--muted); font-size: 1.2rem; margin: .4rem 0 1.2rem }
.actions { display: flex; flex-wrap: wrap; gap: .6rem; margin: 0 0 1.5rem; padding: 0; list-style: none }
.actions a { display: inline-block; padding: .55rem 1rem; border-radius: 999px; border: 2px solid var(--accent); text-decoration: none; font-weight: 700 }
.actions a.primary { background: var(--accent); color: #fff }
section { margin: 2.2rem 0 }
h2 { font-size: 1.5rem; border-bottom: 3px solid var(--accent); padding-bottom: .3rem; margin: 0 0 1rem }
h3 { font-size: 1.1rem; margin: 0 }
.grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)) }
article { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 1rem 1.1rem; break-inside: avoid }
.stack article { margin-bottom: 1rem }
.sub { color: var(--muted); margin: .1rem 0 .5rem; font-weight: 600 }
.meta { color: var(--muted); font-size: .95rem }
article p { margin: .3rem 0 }
ul { margin: .4rem 0 .2rem; padding-left: 1.2rem }
li { margin: .2rem 0 }
.chips { display: flex; flex-wrap: wrap; gap: .35rem; padding: 0; margin: .6rem 0 0 }
.chips span { background: #fff; border: 1px solid var(--line); border-radius: 999px; padding: .1rem .6rem; font-size: .85rem }
.numbers { list-style: none; padding: 0; display: grid; gap: .4rem }
.numbers strong { font-size: 1.3rem; color: var(--accent); margin-right: .3rem }
footer { padding: 1rem 1.25rem 3rem; color: var(--muted); font-size: .95rem }
@media print {
  .skip, .actions { display: none }
  body { font-size: 11pt }
  article { border: 0; background: none; padding: 0 0 .6rem }
  section { margin: 1rem 0 }
  a { color: inherit; text-decoration: none }
}
</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header>
  <h1>Ranjeet Harishchandre</h1>
  <p class="role">Senior Full Stack Engineer · React, Next.js, TypeScript · Bangalore, India</p>
  <ul class="actions">
    <li><a class="primary" href="${pdf}" download>Download resume (PDF)</a></li>
    <li><a href="mailto:${escape(email)}">Email me</a></li>
    <li><a href="${escape(github)}" rel="noopener">GitHub</a></li>
    <li><a href="${escape(linkedin)}" rel="noopener">LinkedIn</a></li>
    <li><a href="../">Open the 3D version</a></li>
  </ul>
</header>
<main id="main">
  <section aria-labelledby="summary">
    <h2 id="summary">Summary</h2>
    <p>${escape(summary)}</p>
    ${chips(about.chips)}
  </section>
  <section aria-labelledby="experience">
    <h2 id="experience">Experience</h2>
    <div class="stack">${jobs}</div>
  </section>
  <section aria-labelledby="impact">
    <h2 id="impact">Impact in numbers</h2>
    <ul class="numbers">${numbers}</ul>
  </section>
  ${section('projects', 'Featured projects', `<div class="grid">${featured}</div>`, !!featured)}
  ${section('apps', 'Apps', `<p class="meta">Private repositories are listed by description only.</p><div class="grid">${apps}</div>`, !!apps)}
  ${section('more', 'More work and side projects', `<div class="grid">${moreWork}${sideProjects}</div>`, !!(moreWork || sideProjects))}
  ${section('lab', 'Open-source lab', `<div class="grid">${labTools}</div>`, !!labTools)}
  ${section('research', 'Research', `<div class="grid">${research}</div>`, !!research)}
  <section aria-labelledby="skills">
    <h2 id="skills">Skills</h2>
    <div class="grid">${skillCards}</div>
  </section>
  <section aria-labelledby="education">
    <h2 id="education">Education</h2>
    <div class="grid">${education}</div>
  </section>
</main>
<footer>
  <p>Built from the same data as the <a href="../">interactive 3D resume</a>. The 3D site is a fork of Bruno Simon's folio-2025 (MIT).</p>
</footer>
</body>
</html>
`

fs.mkdirSync(path.join(root, 'static/resume'), { recursive: true })
fs.writeFileSync(path.join(root, 'static/resume/index.html'), html)
console.log(`static/resume/index.html written (${(html.length / 1024).toFixed(1)} KB)`)
