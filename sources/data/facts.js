// Resume numbers shown as big 3D numerals on the Impact Plaza (south of the achievements fountain).
// Education, research and the other text boards live in data/boards.js.
// Keep them in sync with the resume (resume-editor-python/build_resume.py).

// Big numbers: `value` is built as extruded 3D text, so only A-Z, 0-9, + . % are allowed.
export const stats = [
    { value: '5.5',  source: 'Experience',           label: 'years building production web apps',      accent: '#8a3ff0' },
    { value: '1M+',  source: 'Recruiterflow',     label: 'users a week on the form I redesigned',     accent: '#ff8039' },
    { value: '50+',  source: 'Reveal HealthTech', label: 'technical interviews conducted',            accent: '#2f9bff' },
    { value: '5',    source: 'Stackera',          label: 'DeFi and crypto products shipped',          accent: '#e8a317' },
    { value: '19M',  source: 'GID-128 benchmark', label: 'approx. Node.js ops/sec in project tests',  accent: '#1fb87a' },
]
