# Improvement plan: make the site clearly Ranjeet's

Goal: keep Bruno Simon's engine (MIT, credited), but make the site look, feel and work like **a resume that
recruiters can use**, not a reskin of his portfolio.

Status: **plan only, nothing here is built yet.** Tick the boxes as work lands.
Decisions locked in: PDF keeps the phone number (PDF only), no domain yet, keep Kounine's music with credit, full tour, Skills in the cookie area,
**light day theme only (done: the cycle is frozen at bright daytime)**, and **a systematic chapter-based game flow with many more 3D resume elements (Phase 3A below)**.

## Ground rules (apply to every phase)

- **Phone number policy (decided):** the number appears **only inside the downloadable resume PDF** (recruiters expect it).
  It must never appear in the site UI, page source, data files, tests, README or repo text. Tests keep checking the HTML,
  menu and data files (not the PDF). Note: a public PDF can be scraped, which is the user's accepted trade-off.
- Never rewrite `static/areas/areas.glb` (breaks Rapier). Change the world at runtime in the `Area` classes.
- Keep `license.md` and the credits tab (Bruno / MIT, Kounine / CC0, fonts / OFL).
- Keep 60 fps at 2x resolution on the dev machine; the quality governor must still work after every change.
- Every phase ends with: `npm run build` passes, `npm run e2e` passes, a visual check in real Chrome.
- Content stays data-driven (`sources/data/*.js`), generators stay as `npm run ...` scripts.

## Phase 1: Look different (low effort, biggest first impression)

- [ ] **Own palette.** Shift the colour atlas (`static/palette.png`) toward the brand purple used in the favicon
      (`#2a1250` to `#7a2bd6`). Script it (`scripts/generate-palette.mjs`) so it is repeatable and reversible.
- [ ] **Car livery.** New colour/decals for the car (vehicle textures in `static/vehicle`), optional "R" badge.
- [x] **Default atmosphere (done).** Light day theme only: `DayCycles.js` freezes the cycle at bright daytime
      (`VITE_DAY_CYCLE_PROGRESS=cycle` brings the full cycle back). Still open: the intro "click to start" backdrop is dark purple;
      lighten it so the first screen matches the day theme.
- [ ] **Tone of voice.** Rewrite remaining signs, achievement texts and loading text in my voice
      (`sources/data/achievements.js`, intro text, controls tab).
- [ ] **Own share image** (generate now, wire the OG tags later once a domain exists), 404 page. Theme colour already done.

Acceptance: side by side with bruno-simon.com, a stranger can tell them apart in the first 5 seconds.

## Phase 2: Auto-play tour ("Auto tour" button)

The car drives itself through the resume while the visitor watches. Any key, click or touch hands control back.

**UX**
- **Full tour (decided):** about 3 minutes, every area, with captions. Add a **Skip ahead** (next stop) button and a progress
  bar so visitors who don't want 3 minutes can jump. (Optionally keep a 60 s "highlights" mode later, not required.)
- Button in three places: intro screen ("Watch the tour"), top-right next to the map button, Options tab. Shortcut key `P`.
- Route (editable in `sources/data/tour.js`): Landing, Career (pause at each job, caption with role + dates),
  Projects (open the board, cycle all 5 cards, about 4 s each), Lab, Social (end on Contact: email, GitHub, LinkedIn, resume PDF).
- Captions: small HUD strip at the bottom ("Recruiterflow, Frontend Developer, 2022 to 2025"), plus a progress dots indicator.
- Controls while running: Space = pause/resume, arrows/any key = take over, Esc = stop. Auto-stops when the tab is hidden.
- Respects `prefers-reduced-motion` (no auto start, tour starts only on button press).

**Tech**
- New `sources/Game/Autopilot.js`. The car's throttle and steering are read in `Player.js` (`accelerating`, steering from
  `inputs.actions`), so the autopilot injects virtual values there when active. No fake keyboard events.
- Pure-pursuit steering toward the next waypoint; slow down for tight turns; boost only on long straights.
- Waypoints are world coordinates from the `respawns` / area references (the same data the map pins use).
- **Stuck handling:** if speed < 0.5 for 2 s, try reverse and re-steer; after 2 failures teleport to the next waypoint
  with the existing fade (same as the map teleport). The tour must always finish.
- Dwell actions per waypoint: `open-projects-board`, `next-project`, `show-caption`, `wait`.
- Achievements: touring should not unlock "driven distance" style achievements unfairly (flag `autopilot` to skip them).

**Tests**
- Playwright: start the tour, assert it reaches career, projects, lab, social within a timeout; pressing a key cancels
  it within one frame; no console errors; real-Chrome run to check it stays at 60 fps.

Effort: 2 to 3 days. Risk: baked props blocking the path, so the route needs one manual pass and the teleport fallback.

## Phase 3A: Resume content in the world + systematic game flow

Problem: the world is mostly scenery, and only the career rails, project board and lab carry real resume content.
Fix: turn the map into **7 chapters** a visitor moves through in order, and put the full resume into 3D objects the car can
reach, bump or read. Everything is built at runtime (extruded text, simple shapes, canvas textures) from `sources/data/*.js`,
so there is no `areas.glb` rewrite and no new model files.

### Game flow (the "systematic" part)

| # | Chapter | Place | What the visitor learns | Exit / next |
|---|---------|-------|--------------------------|-------------|
| 1 | **Hello** | Landing | Name, role, 3-line summary (5.5 yrs, Senior Full Stack Engineer), "Start here" sign | Arrow trail to chapter 2 |
| 2 | **Journey** | Career road | 4 jobs, dates, what I did at each (bullet panels) | Gate arch to chapter 3 |
| 3 | **Work** | Projects board | 5 featured projects now, all 13 later | Gate to chapter 4 |
| 4 | **Lab** | Lab | Open-source tools (GID-128, rh-mi-icon-data, ...) | Gate to chapter 5 |
| 5 | **Skills** | Skills Forge (cookie area) | Every skill as a physical token, by category | Gate to chapter 6 |
| 6 | **Proof** | Impact Plaza (new, runtime) | Education, numbers, publication, hiring experience | Gate to chapter 7 |
| 7 | **Hire me** | Social area | Email, LinkedIn, GitHub, resume PDF, portfolio | Finale card |

- **Chapter HUD:** small pill at the top ("Chapter 2 of 7: Journey") plus 7 dots; dots fill as chapters are completed.
- **Chapter gates:** a 3D arch at the end of each chapter with the next chapter's name. Driving through it plays a short
  sound, shows a one-line toast and updates the HUD. Gates are **soft, not locks**: visitors can still go anywhere
  (the map and teleport stay), but the guided order is the default.
- **Guide trail:** glowing arrows on the ground lead from gate to gate (this is the Phase 5 "guided path", pulled forward).
- **Resume passport:** every chapter has a stamp you earn on arrival. The menu gets a "Resume" tab showing the 7 stamps and a
  text list of everything seen so far; this replaces most of the old achievements list.
- **Finale:** after chapter 7 (or after the auto tour), a "That's the full resume" card with Download PDF, Email me, LinkedIn,
  "Replay tour". Progress is stored in `localStorage`.
- Flow, gates and stamps are data: `sources/data/chapters.js` (name, area, gate position, caption, stamp text).
  The auto tour (Phase 2) simply follows the same chapter list.

### New 3D elements and the resume details they show

1. **Journey (Career)**
   - **Job info boards** next to each stone, shown when the car is within about 8 m (fade in/out): role, company, city, dates and
     2 to 3 short bullets from the resume.
     - Zealit (Jan to Jun 2021): enterprise no-code web-app template platform; foundations in reusable UI and delivery.
     - Stackera (Jun 2021 to Aug 2022): 5 DeFi/crypto products shipped end to end; solo-built crypto exchange (Next.js);
       ported the SPSQ jQuery trading platform to an Electron + React desktop app (Windows/macOS/Linux).
     - Recruiterflow (Aug 2022 to Jun 2025): redesigned the application form used by 1M+ users a week; "React islands"
       approach to modernise a server-rendered Jinja app; AI writing assistant (OpenAI, Bard) and voice-driven navigation.
     - Reveal HealthTech (Aug 2025 to now): frontend engineer on Ecares (HIPAA-compliant); ShadCN, Tailwind,
       TanStack Query/Router, Zustand; WCAG; 50+ technical interviews.
   - **Tech-stack chips:** small extruded badges (React, Next.js, TypeScript, Electron, ...) floating above each stone.
   - **Year ticks** along the road (2021 to 2026) and a "you are here" marker that follows the car (the counter already exists).
2. **Work (Projects)**
   - A small **mascot object per project** on the plaza in front of the board (waveform for Narrator, ID tag for GID-128,
     icon grid for rh-mi-icon-data, shopping crate for MUSUMA, ...). Driving up to one selects that card.
   - Each card gets: one-line problem, stack, outcome/number, link (GitHub/Zenodo/live). Add the remaining resume projects
     plus the newly public repos (credaryn, resume-grader, capital-first-trading) as a second page ("More work").
3. **Lab:** keep the 8 tools, add one-line "why it exists" and a benchmark chip on GID-128 (about 19M ops/s on Node.js, 1.2M on Python).
4. **Skills Forge:** as in Phase 3 (skill tokens, 4 categories, "skills discovered X / N", modal list). Add a **category rack**
   behind the oven so each token's category is visible when it lands.
5. **Impact Plaza (new, built at runtime near the end of the road)**
   - **Giant numerals you can bump (physics bodies):** "1M+ users / week", "50+ interviews", "5 DeFi products", "5.5 years",
     "~19M ops/s" (GID-128). Each shows a caption when touched.
   - **Education arch:** a mortarboard-topped signpost with two scroll boards: M.Sc. Computer Science, P.V.P. College (2021, 8.2/10)
     and B.Sc. Computer Science, Deolali College (Univ. of Pune).
   - **Publication podium:** the Narrator paper on a pedestal with a "Read on Zenodo" action.
   - **GitHub wall:** a 3D bar chart of recent contribution counts. Data is a snapshot generated by `npm run github-stats`
     (uses `gh`, no tokens in the repo), so there is no runtime API call and no tracking.
6. **Hire me (Social)**
   - Use the 5 empty plinths: Resume PDF, Portfolio, Narrator paper, plus a **"Hire me" booth** (a small kiosk) opening the
     contact modal. The PDF keeps the phone number; nothing else does.
7. **Testimonials (optional, needs content from you):** a row of signposts along the road with short LinkedIn recommendations.
   Skipped unless you provide real quotes with permission.

### Achievements become resume milestones
Replace generic game achievements with ones that reveal facts when unlocked, for example "Reached Recruiterflow" (shows the
1M+ users line), "Bumped the 50+ interviews sign", "Forged 25 skills", "Visited all 7 chapters". Keep about 12 achievements.

### Build order inside this phase
1. `chapters.js` + HUD + gates + guide trail (the flow skeleton, testable on its own).
2. Career info boards and tech chips (largest content gain per effort).
3. Impact Plaza (numerals, education arch, publication, GitHub wall).
4. Skills Forge spike, then full build.
5. Project mascots and "More work" page, Hire-me booth.
6. Resume tab (passport) and milestone achievements.

### Acceptance and tests
- A first-time visitor can follow the arrows from Hello to Hire me and see **every** section of the PDF resume in the world
  (summary, experience, projects, skills, education, links) without any text-only menu.
- Every resume fact in the world comes from `sources/data/*.js`; a Playwright test checks the data matches the checked-in facts
  and that no phone number appears anywhere.
- Each new element is checked in real Chrome (GPU) for readability at the default zoom and at 60 fps; text is large enough
  on a phone screen; info boards never overlap the car's path.
- Draw calls stay under about 400. Reuse materials and instancing, build text meshes once and cache them.

Effort: about 5 to 7 days in total (flow skeleton 1, career boards 1, Impact Plaza 1.5, Skills Forge 1.5, projects and booth 1, resume tab and polish 1).
Risks: text legibility in 3D (use big extruded text and canvas panels), info boards cluttering the road (proximity fade),
and physics cost of many numeral bodies (cap at about 6, sleep them when far).

## Phase 3: Things a resume needs that his site lacks

- [ ] **Contact + resume download in the social area.** Fill the 5 empty plinths with new icons built at runtime
      (extruded shapes, like the landing letters): Resume PDF, Portfolio site (`ranjeet-h-resume.vercel.app`),
      Narrator paper (Zenodo), plus the existing Mail / GitHub / LinkedIn. Slot logic already exists (`social.js` `slot`).
- [ ] **Resume PDF (decided: keep the phone number in it).** Build it with `resume-editor-python/build_resume.py`, copy it to
      `static/resume/Ranjeet-Harishchandre-Resume.pdf`. Add `npm run resume-pdf` to copy the latest build so the PDF never goes stale.
      This is the only place the number may appear (see ground rules).
- [ ] **"Hire me" interaction.** One obvious point near the landing area: opens a small modal with email, LinkedIn, PDF.
- [ ] **Skills area (location decided: the Cookie area becomes "Skills Forge").** Why this spot:
      the cookie area already has an oven and a spawner that shoots physical tokens, a counter, a banner and a quiet corner of the map,
      so no new world geometry is needed. Bowling stays as the fun extra.
      - The spawner emits **skill tokens** (runtime-built extruded text, same technique as the RANJEET letters) instead of cookies.
        Each token is one real skill from the resume. A signboard shows the category being "forged".
      - Content comes from `build_resume.py`, kept in `sources/data/skills.js`:
        **Frontend:** React, Next.js, TypeScript, JavaScript, HTML, CSS, TanStack Query, Redux, Zustand, TanStack Router, Tailwind, SCSS, ShadCN UI, Webpack, Babel, Jest.
        **Frontend engineering:** architecture, system design, component libraries, design systems, performance, accessibility (WCAG), AI integrations, technical leadership, testing.
        **Backend and systems:** Node.js, FastAPI, MongoDB, REST, SQLModel, SQLite, Electron, Rust, Tokio, Axum.
        **Tools:** Git, Figma-to-code, CI/CD.
      - A small counter "skills discovered X / N" replaces the cookie counter; the achievements become "Discover every skill" tiers
        (replace the 4 cookie achievements). A "Skills" modal lists everything for people who don't want to play.
      - **Spike first (about 1 day):** confirm the instanced cookie group can take a different geometry per token without breaking
        physics or the frustum culling. **Fallback if the spike fails:** a runtime-built "Skills board" (like the projects board, no physics)
        placed beside the cookie oven, with category tabs.
      - The tour visits Skills between Lab and Social.
- [ ] **Education + impact signs.** Small signposts: M.Sc. / B.Sc., "1M+ users/week" (Recruiterflow), "50+ interviews"
      (Reveal). Facts come from `build_resume.py`; keep them in `sources/data/facts.js`.

## Phase 4: Recruiter-friendly fallback ("Skip the game")

- [ ] Button on the intro: **Skip the game** opens `/resume`, a fast plain-HTML page generated from the same data files
      (career, projects, lab, links, education), printable, with a PDF link.
- [ ] `noscript` and `<meta>` summary in `index.html`; JSON-LD `Person` schema for search engines.
- [ ] Keyboard and screen-reader pass on the menu and modals (focus order, aria labels, visible focus).
- [ ] **Lite mode** auto-selected on low-end phones or when the governor reaches the low preset twice: lower density,
      shorter draw distance, no post-processing extras.

Effort: 1 to 2 days. Highest practical value for hiring managers and automated screeners.

## Phase 5: Guided path and polish

- [ ] **Start here** sign at the landing area plus ground arrows that lead Career, Projects, Lab, Contact in order
      (same waypoints as the tour). Hide the arrows once the visitor has visited all areas.
- [ ] **Circuit.** Replace the OFFLINE state with a local personal best (`localStorage`) and rename it "Time trial".
- [ ] Achievements trimmed to ones that make sense for a resume; "Traveler" counts only areas that exist.
- [ ] **Music (decided): keep Kounine's CC0 tracks** and credit him clearly. Credits tab already names him with his Linktree link;
      add a one-line "Music by Kounine" note on the intro/loading screen and in the README. Keep total audio under 5 MB.
- [ ] Remove the empty "Distinctions" sign effect if possible at runtime (hide the ribbon/sign nodes).

## Phase 6: Ship

- [ ] Deploy (Vercel), cache headers for `static/`, gzip/brotli check, Lighthouse run on `/resume` (target 95+).
- [ ] **No domain yet (decided):** ship on the free Vercel URL first. Generate the share image now, but add `og:image`,
      `og:url` and canonical tags only when the final domain exists (they need absolute URLs). Single config value in `index.html`.
- [ ] Update `README.md`, the memory note, and run the full test suite on the deployed URL (Playwright `baseURL` override).

## Suggested order

1. Phase 4 (fallback page) and Phase 1 (look): fastest wins, least risk.
2. **Phase 3A** (chapter flow, career boards, Impact Plaza, Skills Forge, Hire-me booth). It is the biggest gain in resume content.
3. Phase 3 contact/PDF/social icons (shares the Hire-me booth work with 3A).
4. Phase 2 auto-play tour (follows the chapter list from 3A, finale is the Hire me chapter).
5. Phase 5 polish, then Phase 6 ship.

## Open questions

1. ~~PDF phone number~~ decided: keep it in the PDF (recruiters want it), nowhere else.
2. ~~Domain~~ none yet: build everything domain-independent (relative URLs), use the Vercel preview URL for now,
   and add OG image/canonical tags in one small step when a domain exists.
3. ~~Music~~ decided: keep Kounine's CC0 music, credited.
4. ~~Tour length~~ decided: full tour (about 3 min) with skip-ahead.
5. ~~Skills location~~ decided: cookie area becomes Skills Forge (spike first, fallback skills board).
6. ~~Theme~~ decided: light day only.
7. **Open, need your input (not blocking):** (a) do you have LinkedIn recommendations you are happy to show as testimonial signs?
   (b) show all 13 resume projects in the world, or only the best 8 to 9? (c) include private projects (MUSUMA CSP Portal) with
   names only, as the resume already does?

## Definition of done (whole plan)

- Visually distinct from bruno-simon.com at first glance; credits still honest.
- Every section of the PDF resume is visible somewhere in the 3D world, reached through the 7-chapter flow with gates, HUD and a finale card.
- Auto tour completes on its own in about 3 minutes (full tour), can be skipped ahead and interrupted at any time.
- `/resume` fallback works without WebGL and passes a basic accessibility check.
- 60 fps at 2x on the dev machine, governor still steps down on slow machines.
- Phone number only inside the resume PDF (not in the site, source, data, tests or README); no analytics or third-party tracking requests.
- `npm run build` and `npm run e2e` green, plus a real-Chrome visual pass on every changed area.

---

## Status (2026-12-16)

Verified with `npm run e2e` (34 specs: existing 21 plus `features.spec.mjs` 13, all passing) and by looking at the screenshots in `test-results/`.

**Done**
- Phase 2: auto tour (`Game/Autopilot.js`, `data/tour.js`, `data/route.js`), `P` key, Space pause, Esc or any driving key takes over, Skip ahead, caption HUD with dots, buttons on the intro, under the map button and in Options, stuck handling (reverse, then hop), stops when the tab is hidden, no distance counted while touring, summary card waits until the tour ends. Not done: the "reduced motion" rule is satisfied only because the tour never starts by itself.
- Phase 3A: chapters, HUD, ground arrows, Start here sign (the purple gate arches were removed on request), Skills Forge (37 tokens, category rack), project mascots, GitHub contribution wall (`npm run github-stats`), resume passport tab, milestone achievements (15), Impact Plaza, boards.
- Phase 3: PDF (with phone, by decision), resume download and social props, Hire me booth and card, Education and impact signs.
- Phase 4: `/resume/` page, skip link, noscript, JSON-LD, aria labels on the menu and canvas, Lite mode (phones, weak devices, `?lite`, remembered Options choice).
- Phase 5: Start here and arrows, circuit personal best (local, no server), achievements trimmed, music credit on the intro and README, Distinctions sign hidden.
- Phase 6: `vercel.json` cache and security headers, README, 404 page, `BASE_URL` override for Playwright.
- Phase 1: share image generated (`static/share.png`, no og tag until there is a domain), 404 page, achievements rewritten in plain voice.

**Not done (left out on purpose or still open)**
- Career: floating tech-stack chips above each stone, year ticks and a "you are here" marker (the job boards already show the stack chips).
- Lab: "why it exists" lines (needs your own words, not guesses). GID-128 benchmark is already in its card facts.
- Phase 1: palette shift (`palette.png` and its `.ktx` copy), car livery, full tone-of-voice pass over the intro and controls text, lighter intro backdrop.
- Testimonials (needs real quotes with permission).
- Lighthouse run on `/resume/` (needs a package download, not run). Full keyboard and screen-reader pass was limited to labels, not a manual audit.
- Running the e2e suite against the deployed URL (override exists, not run).
