import { Game } from './Game.js'
import { categories } from '../data/skills.js'
import boardsData from '../data/boards.js'

/**
 * "Resume" tab of the menu: a passport with one stamp per chapter, progress counters,
 * the list of skills (forged ones light up) and quick links. It replaces most of the old achievements list.
 */
export class ResumePassport
{
    constructor()
    {
        this.game = Game.getInstance()

        this.element = document.querySelector('.js-passport')
        if(!this.element)
            return

        this.render()

        const item = this.game.menu.items.get('resume')
        if(item)
            item.events.on('opened', () => this.render())
    }

    countOf(name)
    {
        const group = this.game.achievements.groups.get(name)
        if(!group)
            return 0
        return group.progress instanceof Set ? group.progress.size : group.progress
    }

    render()
    {
        const chapters = this.game.chapters
        const forged = this.game.world.areas?.cookie?.skillForge?.forged ?? 0
        const forgedNames = new Set()
        let remaining = forged
        for(const category of categories)
        {
            for(const skill of category.skills)
            {
                if(remaining-- > 0)
                    forgedNames.add(skill)
            }
        }

        const stamps = chapters.items.map((item, index) => /* html */`
            <div class="stamp ${item.done ? 'is-done' : ''}">
                <span class="num">Chapter ${index + 1}</span>
                <span class="name">${item.title}</span>
            </div>
        `).join('')

        const counters = [
            [ 'Chapters', chapters.doneCount, chapters.items.length ],
            [ 'Signs', this.countOf('boards'), boardsData.length ],
            [ 'Job boards', this.countOf('jobs'), 4 ],
            [ 'Numbers', this.countOf('numbers'), 5 ],
            [ 'Skills forged', forged, categories.reduce((sum, category) => sum + category.skills.length, 0) ],
        ].map(([ label, value, total ]) => `<span class="counter">${label} <strong>${value} / ${total}</strong></span>`).join('')

        const seen = chapters.items.filter(item => item.done).map(item => `<li><strong>${item.title}.</strong> ${item.caption}</li>`).join('')

        const skills = categories.map(category => /* html */`
            <div class="passport-title">${category.title}</div>
            <ul class="skill-list" style="--accent: ${category.accent}">
                ${category.skills.map(skill => `<li class="${forgedNames.has(skill) ? 'is-forged' : ''}">${skill}</li>`).join('')}
            </ul>
        `).join('')

        this.element.innerHTML = /* html */`
            <div class="title">Resume passport</div>
            <p class="text passport-lead">Ranjeet Harishchandre, Senior Full Stack Engineer. One stamp per chapter, earned by driving there.</p>
            <div class="stamps">${stamps}</div>
            <div class="passport-title">Progress</div>
            <div class="counters">${counters}</div>
            <div class="passport-title">${seen ? 'What you have seen' : 'Nothing stamped yet'}</div>
            ${seen ? `<ul class="seen">${seen}</ul>` : '<p class="text">Follow the glowing arrows, or press the chapter pill at the top left.</p>'}
            <div class="passport-title">Skills</div>
            <p class="text text-small text-faded">Forge them at the oven in the Skills chapter. Lit tags are forged.</p>
            ${skills}
            <div class="links">
                <a href="./resume/Ranjeet-Harishchandre-Resume.pdf" download>Download PDF</a>
                <a href="./resume/">Plain-text resume</a>
                <a href="mailto:ranjeetharishchandre@gmail.com">Email me</a>
                <button type="button" class="js-passport-tour">Watch the auto tour</button>
            </div>
        `

        const tour = this.element.querySelector('.js-passport-tour')
        tour.addEventListener('click', () =>
        {
            this.game.menu.close()
            if(this.game.autopilot)
                this.game.autopilot.start()
        })
    }
}
