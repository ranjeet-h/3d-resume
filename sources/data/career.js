// Career timeline for the 3D career area.
// Keys are the baked texture names of the stones in areas.glb (their label PNGs live in static/career/,
// regenerate them with `npm run career-labels`). The stones are listed in the order they sit on the rails.
// Dates are decimal years (2021.5 = June 2021). Omit `end` for the current job.
// Stones not listed here are hidden.
//
// The rails in the model have fixed lengths, so the year counter is stretched to fit: while the car is on a
// job's rail, the counter goes from the job's start to its end date.

export const presentYear = 2026.95 // Where the counter ends for the current job

export default {
    careerHetic:           { company: 'Zealit Solutions',  role: 'React Developer Intern',       start: 2021.0,  end: 2021.5  },
    careerUzik:            { company: 'Stackera',          role: 'Associate Software Developer', start: 2021.5,  end: 2022.58 },
    careerImmersiveGarden: { company: 'Recruiterflow',     role: 'Frontend Developer',           start: 2022.58, end: 2025.5  },
    careerOnlineTeacher:   { company: 'Reveal HealthTech', role: 'Frontend Engineer',            start: 2025.58 },
}

// Board content shown next to each stone (same keys as above). Facts come from the resume
// (resume-editor-python/build_resume.py), keep them in sync. Bullets are kept short, they are read in 3D.
export const details = {
    careerHetic: {
        dates: 'Jan 2021 – Jun 2021',
        location: 'Pune (Remote)',
        bullets: [
            'Built features for an enterprise no-code web-app template platform.'
        ],
        tech: [ 'React', 'JavaScript' ]
    },
    careerUzik: {
        dates: 'Jun 2021 – Aug 2022',
        location: 'Pune (Hybrid)',
        bullets: [
            'Shipped five DeFi and cryptocurrency products end to end across React, Next.js, TypeScript and the MERN stack.',
            'Built a crypto exchange solo in Next.js, TypeScript and Tailwind.',
            'Ported SPSQ, a jQuery crypto-trading platform, to a cross-platform Electron + React desktop app.'
        ],
        tech: [ 'React', 'Next.js', 'TypeScript', 'Electron', 'MERN' ]
    },
    careerImmersiveGarden: {
        dates: 'Aug 2022 – Jun 2025',
        location: 'Bangalore',
        bullets: [
            'Redesigned the core application form used by 1M+ people every week.',
            'Introduced a React-islands pattern to modernise the Jinja app incrementally and improve page speed without a framework migration.',
            'Built an AI writing assistant and voice-driven navigation using OpenAI and Bard APIs.'
        ],
        tech: [ 'React', 'TypeScript', 'OpenAI', 'Jinja' ]
    },
    careerOnlineTeacher: {
        dates: 'Aug 2025 – Present',
        location: 'Bangalore',
        bullets: [
            'Builds the frontend for Ecares, a HIPAA-compliant healthcare platform, with React, ShadCN UI and Tailwind.',
            'Owns component architecture, responsive UI, performance and WCAG accessibility across product delivery.',
            'Conducted 50+ technical interviews for frontend and full-stack roles.'
        ],
        tech: [ 'React', 'ShadCN', 'Tailwind', 'TanStack', 'Zustand' ]
    },
}
