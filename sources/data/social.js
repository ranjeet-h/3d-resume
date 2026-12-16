// `slot` is the position (0-7) on the semicircle of the social area. The baked icon statues of the model are:
// 3 = mail, 5 = GitHub, 6 = LinkedIn. The other slots hold icons built at runtime (World/SocialProps.js), named by `icon`.
// `url` opens in a new tab, `action: 'hire'` opens the contact card (booth).
export default [
    { name: 'Mail', url: 'mailto:ranjeetharishchandre@gmail.com', slot: 3, align: 'right' },
    { name: 'GitHub', url: 'https://github.com/ranjeet-h', slot: 5, align: 'left' },
    { name: 'LinkedIn', url: 'https://www.linkedin.com/in/ranjeet-harishchandre-8bab48151/', slot: 6, align: 'left' },
    { name: 'Resume PDF', url: './resume/Ranjeet-Harishchandre-Resume.pdf', slot: 1, align: 'right', icon: 'pdf' },
    { name: 'Resume page', url: './resume/', slot: 0, align: 'right', icon: 'page' },
    { name: 'Portfolio', url: 'https://ranjeet-h-resume.vercel.app', slot: 2, align: 'right', icon: 'globe' },
    { name: 'Narrator paper', url: 'https://zenodo.org/records/18671099', slot: 4, align: 'right', icon: 'paper' },
    { name: 'Hire me', action: 'hire', slot: 7, align: 'left', icon: 'booth' },
]
