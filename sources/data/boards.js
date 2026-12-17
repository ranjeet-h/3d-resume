// Multi-page wooden sign boards placed around the world (see Game/World/SignBoard.js).
// One theme colour each: orange, blue, purple, green, pink, gold. `x`, `z` are world coordinates.
// Facts come from the resume (resume-editor-python/build_resume.py), keep them in sync.
// Never write "lead" wording for Reveal HealthTech: the role there is Frontend Engineer.

export default [
    {
        id: 'about',
        title: 'About',
        theme: 'orange',
        x: 36.3, z: 43.4,
        pages: [
            {
                title: 'Ranjeet Harishchandre',
                subtitle: 'Senior Full Stack Engineer',
                meta: '5.5 years of experience',
                bullets: [
                    'Senior full stack engineer with frontend depth in React, Next.js and TypeScript.',
                    'Redesigned a recruiting form used by 1M+ people every week.',
                    'Strong in component architecture, performance and accessibility.',
                    'Full stack with Node.js, FastAPI and MongoDB, plus open-source Rust.'
                ],
                chips: [ 'React', 'Next.js', 'TypeScript' ]
            },
            {
                title: 'What I do best',
                subtitle: 'Frontend engineering',
                bullets: [
                    'Reusable component architecture and design systems.',
                    'State management, data fetching and caching.',
                    'Web performance optimisation and WCAG accessibility.',
                    'AI-enabled product features and API integration.'
                ],
                chips: [ 'Architecture', 'Performance', 'WCAG' ]
            },
            {
                title: 'Right now',
                subtitle: 'Frontend Engineer, Reveal HealthTech',
                meta: 'Since Aug 2025',
                bullets: [
                    'Building the frontend for Ecares, a HIPAA-compliant healthcare platform.',
                    'Conducted 50+ technical interviews for frontend and full-stack roles.'
                ],
                chips: [ 'React', 'ShadCN', 'TanStack' ]
            }
        ]
    },
    {
        id: 'education',
        title: 'Education',
        theme: 'blue',
        topper: 'cap',
        x: 73.6, z: 19,
        pages: [
            {
                title: 'M.Sc. Computer Science',
                subtitle: 'P.V.P. College, University of Pune',
                meta: '2021  ·  8.2 / 10',
                bullets: [],
                chips: [ 'M.Sc.', '2021', '8.2 / 10' ]
            },
            {
                title: 'B.Sc. Computer Science',
                subtitle: 'Deolali College, University of Pune',
                meta: '2018  ·  62%',
                bullets: [],
                chips: [ 'B.Sc.', '2018', '62%' ]
            }
        ]
    },
    {
        id: 'research',
        title: 'Research',
        theme: 'purple',
        topper: 'book',
        x: 55.6, z: 35.4,
        respawn: { x: 59, z: 36.6 },
        pages: [
            {
                title: 'Narrator',
                subtitle: 'Published research on Zenodo',
                meta: 'zenodo.org/records/18671099',
                links: [ { label: 'GitHub repository', url: 'https://github.com/ranjeet-h/narrator' } ],
                bullets: [
                    'Local-first audiobook generation with a deterministic 7-stage pipeline.',
                    'Docling, Kokoro TTS, FFmpeg and FastAPI, with durable, restartable SQLite state.'
                ],
                chips: [ 'Research', 'Local-first' ]
            },
        ]
    },
    {
        id: 'skills',
        title: 'Skills',
        theme: 'green',
        x: 4.5, z: 26.7, // Clear of the oven counter, banner and lamp post, so nothing covers the screen
        respawn: { x: 7, z: 29.2, rotation: 0 }, // drives straight out
        pages: [
            {
                title: 'Frontend',
                subtitle: 'Every day',
                bullets: [
                    'React, Next.js, TypeScript, JavaScript, HTML, CSS',
                    'TanStack Query, Redux, Zustand, TanStack Router',
                    'Tailwind CSS, SCSS, ShadCN UI',
                    'Webpack, Babel, Jest'
                ],
                chips: []
            },
            {
                title: 'Frontend engineering',
                subtitle: 'How I build',
                bullets: [
                    'Frontend architecture and system design',
                    'Component libraries and design systems',
                    'State management, data fetching, caching, API integration',
                    'Performance optimisation, accessibility (WCAG), testing, AI integrations'
                ],
                chips: []
            },
            {
                title: 'Backend and systems',
                subtitle: 'Full stack and low level',
                bullets: [
                    'Node.js, FastAPI, REST APIs',
                    'MongoDB, SQLite, SQLModel',
                    'Electron, Rust, Tokio, Axum'
                ],
                chips: []
            },
            {
                title: 'Tools',
                subtitle: 'Workflow',
                bullets: [
                    'Git',
                    'Figma-to-code workflows',
                    'CI/CD basics'
                ],
                chips: []
            }
        ]
    },
    {
        id: 'moreWork',
        title: 'More work',
        theme: 'gold',
        x: 2.5, z: 39.5, // Open ground off the race track and paths, nothing in front of the screen
        respawn: { x: 5, z: 42, rotation: 0 }, // drives straight out
        pages: [
            {
                title: 'Excalidraw Local',
                subtitle: 'Local-first diagramming desktop workspace',
                meta: 'github.com/ranjeet-h/excalidraw-local',
                bullets: [
                    'React 19, TypeScript, Tauri 2 and Rust.',
                    'Tabs, native file operations, autosave, session recovery, exports and macOS packaging.'
                ],
                chips: [ 'Tauri', 'React 19', 'Rust' ]
            },
            {
                title: 'lipic-js',
                subtitle: 'Transliteration library, TypeScript + WebAssembly',
                meta: 'github.com/ranjeet-h/lipic-js',
                bullets: [
                    'Web text inputs in 27 Indian and South Asian languages.',
                    'npm, CDN, self-hosted and JavaScript fallback modes.'
                ],
                chips: [ 'TypeScript', 'WebAssembly', 'npm' ]
            },
            {
                title: 'VS Code Extension Manager',
                subtitle: 'Developer tool',
                meta: 'github.com/ranjeet-h/vsc-extension-manager',
                bullets: [
                    'Exports and imports extensions and JSONC settings across VS Code, Cursor and VSCodium.',
                    'Editor detection, selective install, progress, cancellation and logs.'
                ],
                chips: [ 'VS Code', 'Cursor', 'VSCodium' ]
            },
            {
                title: 'ag-grid-open',
                subtitle: 'TypeScript-first AG Grid Community wrapper',
                meta: 'github.com/ranjeet-h/ag-grid-open',
                bullets: [
                    'Layered packages with React examples.',
                    'Rust/WebAssembly hot paths, parity validation and automated performance benchmarks.'
                ],
                chips: [ 'TypeScript', 'Rust', 'WebAssembly' ]
            },
            {
                title: 'LAN Chat',
                subtitle: 'Peer-to-peer chat in Rust',
                meta: 'github.com/ranjeet-h/LAN-chat-app-rust',
                bullets: [
                    'mDNS discovery and direct TCP messaging.',
                    'Tokio async daemon over Unix sockets, separate from the egui frontend.'
                ],
                chips: [ 'Rust', 'Tokio', 'egui' ]
            },
            {
                title: 'ROHO',
                subtitle: 'Proof-of-work blockchain in Rust',
                meta: 'github.com/ranjeet-h/roho-rh-blockchain',
                bullets: [
                    'BLAKE3 hashing, Schnorr/secp256k1 signatures and a UTXO ledger.',
                    'Axum REST API.'
                ],
                chips: [ 'Rust', 'Axum', 'BLAKE3' ]
            }
        ]
    },
    {
        id: 'apps',
        title: 'Apps & Tools',
        theme: 'teal',
        x: 26.5, z: 58,
        respawn: { x: 29, z: 60.5, rotation: Math.PI / 4 },
        pages: [
            {
                title: 'Resume Grader',
                subtitle: 'Native Mac app for reviewing resumes',
                meta: 'github.com/ranjeet-h/resume-grader',
                bullets: [
                    'Reads PDFs on the Mac (PDFKit, Apple Vision) and lets you check the text before anything leaves the device.',
                    'Five-part 0 to 100 score against a job description, with your own notes and shortlist export.',
                    'Built for human review, never for automated hiring decisions.'
                ],
                chips: [ 'macOS', 'Local-first', 'CLI' ]
            },
            {
                title: 'Provenance',
                subtitle: 'Local-first academic text-reuse detection',
                meta: 'github.com/ranjeet-h/provenance',
                bullets: [
                    'Compares selected submissions and reference work, and links every match to its source passage.',
                    'Pairwise and per-student evidence in one review session.',
                    'Exports signed reports and reference archives, the decision stays human.'
                ],
                chips: [ 'Rust', 'Desktop', 'Local-first' ]
            },
            {
                title: 'Credaryn',
                subtitle: 'Verifiable documents, from software to paper',
                meta: 'github.com/ranjeet-h/credaryn',
                bullets: [
                    'Seals generated PDFs with standards-based PAdES signatures.',
                    'Carries the signed claims onto paper as a machine-readable seal.',
                    'One normalised verifier for both, no mandatory cloud service.'
                ],
                chips: [ 'TypeScript', 'PAdES', 'Apache-2.0' ]
            },
            {
                title: 'Supplier Mend',
                subtitle: 'Shopify supplier discrepancy and credit ledger',
                meta: 'Private repository',
                bullets: [
                    'Compares ordered, received and invoiced quantities, claims the difference and tracks the credit.',
                    'NestJS 11 and Fastify API on PostgreSQL with Drizzle, plus a separate background worker.',
                    'Shopify React Router frontend, with a shadcn/ui and Tailwind Storybook.'
                ],
                chips: [ 'NestJS', 'PostgreSQL', 'Shopify' ]
            },
            {
                title: 'BhoomiKosh',
                subtitle: 'Offline-first farming toolkit for India',
                meta: 'Private repository',
                bullets: [
                    'Water and borewell siting, soil and fertiliser, crop protection, irrigation, accounts and schemes.',
                    'No login, no ads, no server: works without internet at zero running cost.',
                    'React 19, Vite and Capacitor app with a Python and Google Earth Engine data pipeline.'
                ],
                chips: [ 'React 19', 'Capacitor', 'Python' ]
            },
            {
                title: 'Scrigno',
                subtitle: 'Encrypted private notes for Android',
                meta: 'Private repository, in closed testing',
                bullets: [
                    'Notes and secrets stay on the phone, encrypted.',
                    'No account, no server, no ads and no analytics.',
                    'Offline Android app, version 0.4.0.'
                ],
                chips: [ 'Android', 'Encryption', 'Offline' ]
            },
            {
                title: 'GID-128',
                subtitle: 'Open-source sortable ID library',
                meta: 'github.com/ranjeet-h/giga-id',
                bullets: [
                    'Rust core with JavaScript/TypeScript and Python bindings for 128-bit identifiers.',
                    'Project benchmarks report about 19M ops/sec on Node.js and 1.2M on Python, with results dependent on runtime and test setup.',
                    'Measured ahead of UUIDv4 and ULID in the project benchmarks.'
                ],
                chips: [ 'Rust', 'TypeScript', 'Python' ]
            },
            {
                title: 'rh-mi-icon-data',
                subtitle: 'Published npm CLI and React runtime',
                meta: 'github.com/ranjeet-h/rh-mi-icon-data',
                bullets: [
                    'Material Symbols load on demand through GitHub and jsDelivr instead of bundling full icon sets.',
                    'Deterministic releases use Git tags.'
                ],
                chips: [ 'npm', 'React', 'CLI' ]
            }
        ]
    },
    {
        id: 'sideProjects',
        title: 'Side projects',
        theme: 'red',
        x: 3.5, z: 51.9,
        respawn: { x: 7.2, z: 54.2, rotation: - Math.PI / 4 },
        pages: [
            {
                title: 'QuillFix',
                subtitle: 'macOS menu bar grammar fixer',
                meta: 'github.com/ranjeet-h/quillfix',
                bullets: [
                    'One click corrects the grammar and spelling of the selected text.',
                    'Runs a local MLX model, so nothing leaves the Mac.',
                    'Rust 2024 with mlx-rs and Hugging Face model downloads.'
                ],
                chips: [ 'Rust', 'MLX', 'macOS' ]
            },
            {
                title: 'Codivex MCP Server',
                subtitle: 'Local code search engine in Rust',
                meta: 'github.com/ranjeet-h/codivex-mcp-server',
                bullets: [
                    'Gives Cursor, Claude and Zed local code search through the Model Context Protocol.',
                    'Ships with deployment, security, CLI and client-setup docs.',
                    'Performance testing and a production tuning benchmark matrix.'
                ],
                chips: [ 'Rust', 'MCP', 'Search' ]
            },
            {
                title: 'CloudRAID',
                subtitle: 'Multi-cloud deployment platform',
                meta: 'Private repository',
                bullets: [
                    'CLI, REST/gRPC control plane and operations dashboard in one monorepo.',
                    'Cost intelligence, rollback and threshold-driven failover across AWS, GCP, Azure and Cloudflare.',
                    'Deploys images, Dockerfile or Compose apps, or Go, Node, Python, Java, .NET and Rust sources.'
                ],
                chips: [ 'Go', 'Multi-cloud', 'Failover' ]
            },
            {
                title: 'Temple Breakout',
                subtitle: 'Original 3D endless runner',
                meta: 'Private repository',
                bullets: [
                    'Fully 3D runner in Rust and Bevy 0.20, macOS-native first.',
                    'Pure-Rust game core kept separate from the Bevy app layer.',
                    'Format, lint and test gate in one command.'
                ],
                chips: [ 'Rust', 'Bevy', 'Game' ]
            },
            {
                title: 'Algomantle',
                subtitle: 'Rust algo-trading workspace',
                meta: 'Private repository',
                bullets: [
                    'Rust workspace with a native UI app and a one-command quality gate.',
                    'Paired with data pipelines that prepare Indian stock and crypto datasets.'
                ],
                chips: [ 'Rust', 'Trading', 'Data' ]
            },
            {
                title: 'Capital-First Trading',
                subtitle: 'Free offline study book for Indian markets',
                meta: 'github.com/ranjeet-h/capital-first-trading',
                bullets: [
                    '136 chapters with quizzes, interactive demos and five working tools.',
                    'No accounts and no server: everything runs on the reader\'s device.',
                    '100 unit tests and 117 end-to-end tests.'
                ],
                chips: [ 'JavaScript', 'Offline', 'MIT' ]
            },
            {
                title: 'Study books',
                subtitle: 'Agentic AI and interview preparation',
                meta: 'Live on GitHub Pages',
                bullets: [
                    'Agentic AI Engineering Study Book: a production-first mdBook.',
                    'Full Stack Interview Preparation Guide: frontend, backend, databases, cloud, system design and AI.'
                ],
                chips: [ 'mdBook', 'Interview prep', 'Open source' ]
            },
            {
                title: 'Starter templates',
                subtitle: 'Full-stack project starters',
                meta: 'github.com/ranjeet-h',
                bullets: [
                    'Bun, React 19, shadcn/ui, TanStack Router and Query, Express, OpenAPI code generation, Capacitor.',
                    'Vite, React, Tauri, Node, Express and MongoDB desktop template.'
                ],
                chips: [ 'React 19', 'Tauri', 'OpenAPI' ]
            }
        ]
    },
    {
        id: 'hire',
        title: 'Hire me',
        theme: 'pink',
        x: 34.9, z: -14.4, // Just clear of the lamp post behind the left frame
        respawn: { x: 36.76, z: -11.74 },
        pages: [
            {
                title: 'Email',
                subtitle: 'The best way to reach me',
                meta: 'ranjeetharishchandre@gmail.com',
                bullets: [ 'Use the mailbox here to open your mail app.' ],
                chips: []
            },
            {
                title: 'GitHub',
                subtitle: 'Code and open source',
                meta: 'github.com/ranjeet-h',
                bullets: [ 'Rust, TypeScript and React projects, most of them public.' ],
                chips: []
            },
            {
                title: 'LinkedIn',
                subtitle: 'Experience and recommendations',
                meta: 'linkedin.com/in/ranjeet-harishchandre-8bab48151',
                bullets: [ 'Four roles from 2021 to today.' ],
                chips: []
            }
        ]
    }
]

// Slides shown on the neon scoreboard of the bowling lane while nobody is playing
// (Game/World/ScoreboardSlides.js). `kind`: 'intro' | 'stats' | 'timeline' | 'chips' | 'list'.
export const scoreboardSlides = [
    {
        kind: 'intro',
        kicker: 'HELLO',
        title: 'Ranjeet Harishchandre',
        subtitle: 'Senior Full Stack Engineer',
        lines: [ '5.5 years building production apps with React, Next.js and TypeScript' ],
        accent: '#a257ff'
    },
    {
        kind: 'intro',
        kicker: 'RIGHT NOW',
        title: 'Reveal HealthTech',
        subtitle: 'Frontend Engineer',
        lines: [ 'Ecares, a HIPAA-compliant healthcare platform', 'ShadCN, Tailwind, TanStack, Zustand' ],
        accent: '#2f9bff'
    },
    {
        kind: 'stats',
        kicker: 'IMPACT',
        title: 'Numbers I am proud of',
        stats: [
            { value: '1M+', label: 'users a week on the form I redesigned' },
            { value: '50+', label: 'technical interviews conducted' },
            { value: '19M', label: 'approx. Node.js ops/sec in GID-128 project benchmarks' }
        ],
        accent: '#ff8039'
    },
    {
        kind: 'timeline',
        kicker: 'CAREER',
        title: 'Four jobs, one direction',
        steps: [
            { year: '2021', name: 'Zealit' },
            { year: '2021', name: 'Stackera' },
            { year: '2022', name: 'Recruiterflow' },
            { year: '2025', name: 'Reveal' }
        ],
        accent: '#1fb87a'
    },
    {
        kind: 'chips',
        kicker: 'STACK',
        title: 'What I build with',
        chips: [ 'React', 'Next.js', 'TypeScript', 'Node.js', 'FastAPI', 'MongoDB', 'TanStack', 'Tailwind', 'Rust', 'WCAG' ],
        accent: '#e8a317'
    },
    {
        kind: 'list',
        kicker: 'OPEN SOURCE',
        title: 'Public on GitHub',
        lines: [ 'GID-128, fast unique IDs', 'Narrator, local-first audiobooks', 'rh-mi-icon-data, npm CLI', 'ag-grid-open, Rust and WebAssembly' ],
        accent: '#ff5c9a'
    },
    {
        kind: 'intro',
        kicker: 'HIRE ME',
        title: 'Let us build something',
        subtitle: 'ranjeetharishchandre@gmail.com',
        lines: [ 'github.com/ranjeet-h', 'linkedin.com/in/ranjeet-harishchandre-8bab48151' ],
        accent: '#ff5c9a'
    }
]
