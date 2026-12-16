// The guided path through the 3D resume: 7 chapters, visited in this order (soft order, nothing is locked).
// `area` is the name of the area in the world AND of its respawn point (used by the "Go" buttons).
// Facts shown here must match the resume (resume-editor-python/build_resume.py).

export default [
    {
        id: 'hello',
        area: 'landing',
        title: 'Hello',
        caption: 'Senior Full Stack Engineer, 5.5 years of shipping React, Next.js and TypeScript.'
    },
    {
        id: 'journey',
        area: 'career',
        title: 'Journey',
        caption: 'Four jobs from 2021 to today. Drive down the road and read each stone.'
    },
    {
        id: 'work',
        area: 'projects',
        title: 'Work',
        caption: 'Featured projects: research, open source and production SaaS.'
    },
    {
        id: 'lab',
        area: 'lab',
        title: 'Lab',
        caption: 'Open-source tools and experiments, from a Rust ID library to an npm icon CLI.'
    },
    {
        id: 'skills',
        area: 'cookie',
        title: 'Skills',
        caption: 'The tools and technologies I work with every day.'
    },
    {
        id: 'proof',
        area: 'achievements',
        // The numbers, education and paper are on the plaza south of the fountain, by the pond
        target: { x: 65, z: 28, radius: 10 },
        title: 'Proof',
        caption: 'Numbers, education and published work.'
    },
    {
        id: 'hire',
        area: 'social',
        title: 'Hire me',
        caption: 'Email, GitHub and LinkedIn. Let\'s talk.'
    },
]
