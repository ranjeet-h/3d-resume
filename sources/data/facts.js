// Resume facts shown as 3D objects on the Impact Plaza (next to the achievements area).
// Keep them in sync with the resume (resume-editor-python/build_resume.py).

// Big numbers: `value` is built as extruded 3D text, so only A-Z, 0-9, + . % are allowed.
export const stats = [
    { value: '5.5',  source: 'Experience',        label: 'years building production web apps',       accent: '#8a3ff0' },
    { value: '1M+',  source: 'Recruiterflow',     label: 'users a week on the form I redesigned',     accent: '#ff8039' },
    { value: '50+',  source: 'Reveal HealthTech', label: 'technical interviews conducted',            accent: '#2f9bff' },
    { value: '5',    source: 'Stackera',          label: 'DeFi and crypto products shipped',          accent: '#e8a317' },
    { value: '19M',  source: 'Open source',       label: 'ops/sec, GID-128 ID library on Node.js',    accent: '#1fb87a' },
]

export const education = {
    title: 'Education',
    subtitle: 'University of Pune',
    meta: 'Computer Science',
    bullets: [
        'M.Sc. Computer Science, P.V.P. College, 2021 (8.2 / 10).',
        'B.Sc. Computer Science, Deolali College.'
    ],
    chips: [ 'M.Sc. 2021', '8.2 / 10', 'B.Sc.' ]
}

export const publication = {
    title: 'Narrator',
    subtitle: 'Published research on Zenodo',
    meta: 'zenodo.org/records/18671099',
    bullets: [
        'Local-first audiobook generation: a deterministic 7-stage pipeline.',
        'Docling, Kokoro TTS, FFmpeg and FastAPI with restartable SQLite state.'
    ],
    chips: [ 'Research', 'Local-first' ]
}
