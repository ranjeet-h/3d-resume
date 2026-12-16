// Skills forged by the Skills Forge (Cookie area): one physical token per skill, four categories.
// Keep in sync with the resume (resume-editor-python/build_resume.py) and the Skills board in boards.js.
// "Technical Leadership" is left out on purpose: the role is Frontend Engineer, not a lead role.

export const categories = [
    {
        id: 'frontend',
        title: 'Frontend',
        accent: '#ff8039',
        skills: [
            'React', 'Next.js', 'TypeScript', 'JavaScript', 'HTML', 'CSS', 'TanStack Query', 'Redux',
            'Zustand', 'TanStack Router', 'Tailwind CSS', 'SCSS', 'ShadCN UI', 'Webpack', 'Babel', 'Jest'
        ]
    },
    {
        id: 'engineering',
        title: 'Frontend engineering',
        accent: '#a257ff',
        skills: [
            'Architecture', 'System design', 'Component libraries', 'Design systems', 'Performance',
            'Accessibility (WCAG)', 'AI integrations', 'Testing'
        ]
    },
    {
        id: 'backend',
        title: 'Backend and systems',
        accent: '#1fb87a',
        skills: [
            'Node.js', 'FastAPI', 'MongoDB', 'REST APIs', 'SQLModel', 'SQLite', 'Electron', 'Rust', 'Tokio', 'Axum'
        ]
    },
    {
        id: 'tools',
        title: 'Tools',
        accent: '#e8a317',
        skills: [ 'Git', 'Figma-to-code', 'CI/CD' ]
    },
]

// Flat list in forging order
export const allSkills = categories.flatMap(category => category.skills.map(name => ({ name, category: category.id, accent: category.accent })))
