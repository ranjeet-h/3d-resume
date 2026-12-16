import labData from './lab.js'
import projectsData from './projects.js'
import { allSkills } from './skills.js'
import boardsData from './boards.js'
import chaptersData from './chapters.js'

// Resume milestones: each one is tied to something in the world and tells you a fact once you earn it.
// [ name, title, description, total, unique ]. `name` is the progress group (several items with the same name are tiers).
// `unique` makes the progress a Set of ids, so repeating the same thing does not count twice.
// Progress comes from: Chapters.js (chapters), ChapterGuide.js (arrows), CareerArea.js (jobs), SignBoards.js (boards),
// SkillForge.js (skills), ImpactPlaza.js (numbers), SocialArea.js (contact), Autopilot.js (tour).

export default
[
    [
        'landingLeave',
        'Off we go',
        'Leave the landing area. Every resume starts with a first step.',
        1
    ],
    [
        'areas',
        'Cartographer',
        'Visit every area of the map.',
        9,
        true
    ],
    [
        'chapters',
        'The full resume',
        'Finish all <strong>' + chaptersData.length + '</strong> chapters.',
        chaptersData.length
    ],
    [
        'jobs',
        'Four jobs, one road',
        'Read all four job boards on the career road. Fact: <strong>2021 to today</strong>, from React intern to Frontend Engineer.',
        4,
        true
    ],
    [
        'projects',
        'Show, don\'t tell',
        'Check every project in the <strong>projects</strong> area.',
        projectsData.length,
        true
    ],
    [
        'lab',
        'Open source tinkerer',
        'Check every tool in the <strong>lab</strong> area.',
        labData.length,
        true
    ],
    [
        'boards',
        'Read the fine print',
        'Visit all <strong>' + boardsData.length + '</strong> sign boards.',
        boardsData.length,
        true
    ],
    [
        'numbers',
        'By the numbers',
        'Read all 5 big numbers on the plaza. Fact: <strong>1M+</strong> users a week used the form I redesigned at Recruiterflow.',
        5,
        true
    ],
    [
        'skills',
        'Warming up the forge',
        'Forge <strong>10</strong> skills at the oven.',
        10,
        true
    ],
    [
        'skills',
        'Master of the forge',
        'Forge <strong>' + allSkills.length + '</strong> skills, every one on the resume.',
        allSkills.length,
        true
    ],
    [
        'strike',
        'Strike!',
        'Knock down every pin in one throw.',
        1
    ],
    [
        'circuitFinish',
        'Time trial',
        'Finish a lap of the circuit.',
        1
    ],
    [
        'contact',
        'Let\'s talk',
        'Open a contact link at the Hire me area.',
        1
    ],
    [
        'tour',
        'Along for the ride',
        'Watch the whole auto tour.',
        1
    ],
]
