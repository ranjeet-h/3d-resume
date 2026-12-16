# Improvement plan: make the site clearly Ranjeet's

Goal: keep Bruno Simon's engine (MIT, credited), but make the site look, feel and work like **a resume that
recruiters can use**, not a reskin of his portfolio.

Status: **plan only, nothing here is built yet.** Tick the boxes as work lands.
Decisions locked in: PDF keeps the phone number (PDF only), no domain yet, keep Kounine's music with credit, full tour, Skills in the cookie area.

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
- [ ] **Default atmosphere.** Pick the best time of day and weather for first load (`VITE_DAY_CYCLE_PROGRESS`,
      weather defaults) instead of whatever the clock gives; keep the day/night cycle running afterwards.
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
2. Phase 3 contact/PDF/social icons.
3. Phase 2 auto-play tour (needs Phase 3 contact point as its finale).
4. Skills area spike, then Phase 5 polish, then Phase 6 ship.

## Open questions

1. ~~PDF phone number~~ decided: keep it in the PDF (recruiters want it), nowhere else.
2. ~~Domain~~ none yet: build everything domain-independent (relative URLs), use the Vercel preview URL for now,
   and add OG image/canonical tags in one small step when a domain exists.
3. ~~Music~~ decided: keep Kounine's CC0 music, credited.
4. ~~Tour length~~ decided: full tour (about 3 min) with skip-ahead.
5. ~~Skills location~~ decided: cookie area becomes Skills Forge (spike first, fallback skills board).

## Definition of done (whole plan)

- Visually distinct from bruno-simon.com at first glance; credits still honest.
- Auto tour completes on its own in about 3 minutes (full tour), can be skipped ahead and interrupted at any time.
- `/resume` fallback works without WebGL and passes a basic accessibility check.
- 60 fps at 2x on the dev machine, governor still steps down on slow machines.
- Phone number only inside the resume PDF (not in the site, source, data, tests or README); no analytics or third-party tracking requests.
- `npm run build` and `npm run e2e` green, plus a real-Chrome visual pass on every changed area.
