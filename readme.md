# Ranjeet Harishchandre: a drivable 3D resume

An interactive resume you drive through. Steer a car around a small 3D world to see
where I've worked, what I've built, and how to reach me.

Built on **[folio-2025](https://github.com/brunosimon/folio-2025) by Bruno Simon** (MIT license).
The 3D world, physics and game engine are his work; the content (career, projects, lab, links)
and the changes listed below are mine. His license is kept in [`license.md`](license.md) and he is
credited in the in-game Credits tab.

- **Stack:** Three.js (WebGPU with a WebGL2 fallback, TSL shaders), Rapier physics, GSAP, Howler, Vite
- **Controls:** arrow keys / WASD, `Shift` boost, `Enter` interact, `Esc` close. Touch controls on phones.

## Run it

```bash
npm install --force      # --force: some build plugins have loose peer ranges
cp .env.example .env     # music and console banner are switched on in this file
npm run dev              # http://localhost:5173
npm run build            # production build in dist/
npm run preview          # serve dist/
npm run e2e              # Playwright tests (uses your installed Chrome)
BASE_URL=https://... npx playwright test   # run the specs against a deployed build (no local server)
```

## Where the content lives

| What | File |
| --- | --- |
| Career timeline (4 jobs) | `sources/data/career.js` (+ `npm run career-labels` for the stone labels) |
| Projects board (5) | `sources/data/projects.js` |
| Lab tower (8 open-source tools) | `sources/data/lab.js` |
| Social links, resume PDF, portfolio, paper, Hire-me booth | `sources/data/social.js` |
| 7 chapters and route data | `sources/data/chapters.js`, `sources/data/route.js` (`npm run route`) |
| Sign boards (About, Education, Research, Skills, More work, Apps, Side projects, Hire me) and the scoreboard slides | `sources/data/boards.js` |
| Skills (37, 4 categories) | `sources/data/skills.js` |
| Auto tour stops and captions | `sources/data/tour.js` |
| Milestone achievements | `sources/data/achievements.js` |
| GitHub contribution wall (snapshot) | `sources/data/github.js` (`npm run github-stats`, needs `gh auth login`) |
| Plain-HTML resume page `/resume/` | generated from the files above: `npm run resume-page` |
| Resume PDF | `npm run resume-pdf` copies it from `resume-editor-python` (set `RESUME_PDF` to use another file) |
| Page text, home and credits tabs | `sources/index.html` |

Project and lab images are generated from the `card` field of each entry:

```bash
npm run cards            # project + lab cards (sharp)
npm run career-labels    # career stone labels
npm run glyphs           # 3D letter outlines for the landing name (Nunito Black, OFL)
npm run favicons         # favicons + web manifest
```

## What changed from folio-2025

- **Day-only theme:** the day/night cycle is frozen at bright daytime (`sources/Game/Cycles/DayCycles.js`).
  Set `VITE_DAY_CYCLE_PROGRESS=cycle` in `.env` to bring the full cycle back.
- Landing letters spell **RANJEET** (built at runtime from font outlines, so the `.glb` is untouched).
- Career area, projects board and lab show my data. The year counter follows my real job dates.
- **Seven chapters** (HUD pill, chapter list, beacon, finale card) with ground arrows and a "Start here" sign that lead through them.
- **Auto tour** (`P`, the Tour button, or the intro button): the car drives the whole route by itself with captions. Any driving key takes over.
- **Skills Forge** (the old cookie oven): forge one physical token per skill, progress is kept in `localStorage`.
- **Project decals** painted on the pavement (drive over one to show it on the board), **sign boards** with map pins, the scoreboard cycling resume slides, a **GitHub contribution wall**, social props and a **Hire me** booth.
- **Resume passport** tab in the menu and resume milestones instead of generic achievements.
- **Time trial**: the circuit keeps a personal best on your device (no server).
- **Recruiter fallback**: `/resume/` (plain HTML, print friendly, JSON-LD) plus a skip link, `noscript` text and a 404 page.
- **Lite mode**: the low preset is picked automatically on phones and weak devices (4 GB or less, 2 cores or less), or with `?lite`. The Options toggle remembers your choice.
- Removed Bruno-specific areas (Time Machine, Behind the scene, Altar, Toilet), his analytics tag,
  share image, favicons and project images.
- **Automatic quality governor** (`sources/Game/Quality.js`): if the frame rate stays under 50 fps
  it lowers the render resolution (2x, 1.5x, 1x), then switches to the low preset. It never raises it
  again by itself, so it can't flicker. The Options tab still has a manual High/Low toggle.
- Multiplayer, whispers and the circuit leaderboard need a server and are off (`VITE_SERVER_URL` is empty).

> Do not rewrite `static/areas/areas.glb` with glTF tooling: it breaks the Rapier collider setup.
> Anything that has to change in the world is done at runtime in the matching `Area` class.

## Tests

`npm run e2e` starts its own Vite server on port 5199 (never reuses another one), drives the game in
your installed Chrome with a throw-away profile, and checks the title, data, menu, controls, mobile
layout and that there are no console errors, no phone number and no analytics requests.
Headless Chrome renders in software, so it is slow (2 to 3 fps) but fine for checking behaviour.

## Credits

- 3D world, engine, physics, UI: [Bruno Simon](https://bruno-simon.com), folio-2025, MIT
- Music: [Kounine](https://linktr.ee/Kounine), CC0 (also credited on the intro screen)
- [Three.js](https://threejs.org), [Rapier](https://rapier.rs), [GSAP](https://gsap.com), [Howler](https://howlerjs.com)
- Fonts: Nunito (SIL OFL 1.1)
