# 3D résumé improvement plan

17 December 2026 · Implementation and browser regression review · Uncommitted

The owner authorised continuation after the [world audit](docs/world-audit/README.md). See [changes, screenshots and verification](docs/game-review/README.md) for current status.

Checked items have supporting evidence. **Partial** identifies an implemented change with a remaining check or an unresolved source question. See the [earlier plan](improvement-plan.md) for background.

> **Locked by the owner (17 December 2026).** The Lab-style sign boards, their in-world reading and animation, the Enter / E keys, and the current positions of the More Work, Skills, Side Projects and Hire Me boards and the Start sign are approved. Do not revert or redesign them while working through this plan. Details: [AGENTS.md](AGENTS.md).

**Performance and driving pass (17 December 2026, M4 MacBook Air, headless Chrome with the real GPU)**

- The frame rate was limited by the CPU. Each sign board's fixed wooden parts are now one mesh and only the large shapes cast shadows. Board draw calls fell from about 100 to 23 per frame (about 370 to 300 in total). Back-to-back runs on a busy machine gave about 30% more frames per second.
- Keyboard baseline: cruise 9.5 units/s, boost up to 41, braking from 9 in 0.4 s over 2.3 units, reverse works, U-turn 11 units wide in open ground. A boosted hard turn on the race track can flip the car; it rights itself in about 2.4 s. The reset key brings the car back from the lake.
- 100 seconds of random driving and crashing from twelve places: no errors, no broken physics, all eight boards then opened except About once, straight after a reset, which did not reproduce in three later tries.
- Repeated projects removed from the More Work, Apps and Side Projects boards. More Work now holds a case study of this game and four other public projects.
- Not checked: a physical phone or touchscreen, a controller, other computers.

**Remaining priorities**

1. Compare parking on a physical touchscreen. The Career turn was repeated from both directions. A tight left from the southbound approach at z = 5 meets the Projects structure. Reverse cleared it. Preserve intentional collisions and the explosive shortcut.
2. Check sustained play after several collisions at the waterfront. All six tour legs passed separately with a movable prop, and the uninterrupted rendered tour reached 7/7. See the [driving notes](docs/game-review/README.md).
3. Confirm the experience total and any unpublished outcomes before revising the PDF. Check LinkedIn and Zenodo interactively.
4. Review sustained performance and framing on real hardware. Emulated touch and gamepad mapping are covered.

## What we want to preserve

Keep the engine, terrain, colourful miniature art, vehicle physics, seven chapters, achievements, skill forge, bowling and racing. Crashing, moving props, setting off explosions and recovering are part of play. A toppled book or a rough auto-tour turn alone does not justify removing an asset. Check whether a player can see, approach, use and leave the destination.

Spend first on handling, placement, legibility and accurate content. Reuse existing assets, materials, camera, controls and data. Avoid a new map, new models, replacement physics or a second UI framework. Preserve attribution, the quality governor and the existing PDF-only phone policy.

| Visitor | Success looks like |
|---|---|
| Recruiter, 30 seconds | Finds role, strongest achievement, résumé and contact without playing through chapters |
| Engineering manager, 3 minutes | Understands career progression, decisions, technical depth and outcomes |
| Player, 15 minutes | Enjoys exploring, crashing, recovering, discovering projects and playing mini-games |

## Phase 0 — Map and baseline · P0 · Low cost

- [x] Capture a top-down map and baseline views from spawn, road approaches, parking spots and teleports. Mark roads, intersections, bridges, water, board faces, camera sightlines, fixed colliders, movable props, activation zones and unused space.
- [x] Drive manually on a fresh world and again after disturbing props. Record input device, approach direction, reproducibility and recovery. Run the tour separately.
- [x] Use playthrough.mp4 as leads. Revisit spawn at 00:12, waterfront at 00:53, Projects at 01:21, Skills at 01:53, plaza at 02:10 and 04:09, water at 02:18 and contact framing at 02:31. Compare the supplied Lab GID-128 and Projects MUSUMA CSP Portal screenshots with clean and disturbed scenes.
- [x] Classify each finding as handling, fixed obstruction, intentional play, displaced prop, camera, interaction, content or autopilot. Record what to keep as well as proposed changes.

**Review point reached.** The annotated map and prioritised findings are in the audit. The owner authorised continuing without further approval.

## Phase 1 — Driving · P0 · Low to medium cost

- **Partial** Baseline slow U-turns, parking, reversing, quick direction changes, straight braking, high-speed corners and boost on the same short route. Compare keyboard and touch.
- [x] Tune existing steering sensitivity, turning radius, acceleration, braking, reverse, grip and suspension only where the baseline shows a problem. Change one group at a time and retain previous values for comparison.
- [x] Test flips, collisions, water and getting wedged. Make reset discoverable. Consider assistance only if tuning and recovery leave a repeatable difficulty.

**Pass when** a new player can leave spawn, park, reverse and recover comfortably while momentum, tricks and collisions remain enjoyable.

## Phase 2 — Placement and roads · P0 · Medium cost

Prefer small runtime adjustments. Check actual turning paths, approaches from both sides, sightlines and exits. Keep movable objects in play. Distinguish their initial placement from where a collision sends them.

**Partial** · Changes cover the first exit, bridge, Projects, Skills, Apps, Side Projects, Hire Me and inland Proof parking. All eight board pins have been driven forward and in reverse. All five Projects pads activated in the revised row. A long session with repeated impacts remains unverified.

| Area | Check and improve |
|---|---|
| Landing | Frame the name, About, car and obvious first exit together |
| Career | Separate timeline entrance, labels and adjacent project guidance |
| Projects | Keep five selection pads discoverable and usable around books, lamp and furniture. Preserve drive-over selection |
| Lab | Keep the rug, prompt, board and carousel readable around the workbench and props |
| Skills | Give the oven, token landing area and board clear approaches around lamps and banners |
| Research and Education | Provide distinct viewing spots and room to leave |
| Impact and GitHub wall | Check sculpture spacing, labels, approach, contribution display and shoreline clearance |
| Hire Me | Frame contact actions from arrival and teleport positions |
| Bridges and waterfront | Check permanent pinch points, turning and recovery |
| Circuit and bowling | Preserve racing and bowling. Check signs and career displays during play |

**Pass when** every essential destination can be reached, used and exited manually, including after typical collisions. Document any remaining recovery cases.

## Phase 3 — Interactive résumé boards · P0 · Medium cost

**Reuse the Projects and Lab interaction.** Both [ProjectsArea](sources/Game/World/Areas/ProjectsArea.js) and [LabArea](sources/Game/World/Areas/LabArea.js) already use interactive points, contextual buttons, cinematic focus and return to driving. [Player](sources/Game/Player.js) binds the shared interact action to Enter, E, F and gamepad cross. E already works. Use the existing device prompt and touch controls.

- [x] Pilot on About using [SignBoard](sources/Game/World/SignBoard.js), [SignBoards](sources/Game/World/SignBoards.js) and [board data](sources/data/boards.js). Share only the behaviour needed. Avoid copying area-specific machinery or adding a separate E listener.
- [x] Approach → contextual prompt → interact → focused in-world board → previous/next → open a relevant link if available → close → restore camera and driving. Keep passers-by in control. Prevent the activating key from opening a link on the same press.
- [x] Pause page cycling during reading. Keep the current page stable until the reader moves on. Support existing arrows, scroll where appropriate, touch, controller and exit controls. Hide unavailable actions and avoid duplicate prompts near other interactions.
- [x] Improve title hierarchy, concise summary, type size, contrast, padding, page indicators, orientation and collider fit. Check the car, foreground props and prompt do not obscure text in focus.
- [x] Once the pilot works, apply it where useful to Education, Research, Skills, More Work, Apps, Side Projects and Hire Me. Keep quick information visible from the road. Check existing Projects, Lab, forge and pad interactions for regressions.
- [x] Review board achievements so a drive behind a sign does not count as reading it.

**Pass when** visitors can read every page at their own pace, activate valid links deliberately, close and drive away with no stuck input or camera. Test reopening, rapid exit and switching input devices.

## Phase 4 — Résumé content · P0 · Low cost

- **Partial** Refine the introduction around verified frontend and full-stack work. Check job titles, dates and experience duration. Preserve actual responsibilities.
- **Partial** For each employer and flagship project explain the problem, personal contribution, difficult decision and verified result. Group remaining projects and remove duplication. Separate research from developer tools.
- **Partial** Verify the 5.5-year figure, 1M+ weekly form users, 50+ interviews, five DeFi products and 19M operations per second. Distinguish usage from improvement and supply benchmark context. Flag missing evidence instead of guessing.
- **Partial** Align boards, project cards, passport, tour, scoreboard, impact displays, HTML résumé and PDF. Consider the game as a case study with clear engine attribution.

**Pass when** a short visit communicates role, evidence and next action consistently across formats.

## Phase 5 — Visual polish · P1 · Low to medium cost

- [x] Compare before/after views for saturation, shadows, road edges, contrast, vegetation and object density. Preserve the playful palette.
- [x] Reuse materials, signs, icons and decals for personal identity. Explore area accents only where they improve recognition. Check the existing car emblem and name composition first.

**Pass when** landmarks and routes stand out without losing the existing character.

## Phase 6 — Camera, navigation and UI · P1 · Medium cost

- [x] Check driving distance, forward visibility, occlusion, interaction framing, transitions and teleport orientation.
- [x] Reconcile arrows, rings, diamonds, signs, map and chapter targets. Ensure guidance leads to usable approaches.
- [x] Simplify competing HUD elements, prompts, passport and menus. Make résumé download and contact easy to access at entry and completion. Keep exploration available.

**Pass when** players can identify the next destination, available action and way back without competing instructions.

## Phase 7 — Automatic tour · P1 · Medium cost

- [x] After placement settles, review [route generation](scripts/generate-route.mjs), [route points](sources/data/route.js), [tour content](sources/data/tour.js) and [autopilot](sources/Game/Autopilot.js). Test each leg independently for cornering, braking, arrival and recovery around displaced objects.
- [x] Synchronise chapter and tour progress. Separate travel guidance from arrival captions. Show a specific accomplishment while its subject is framed. Match reading time to content. Stops now last 7–9 seconds. Focused reading pauses cycling.
- [x] Test pause, skip, interruption, manual takeover and final contact framing. Consider controlled movement only on repeatedly failing segments if cheaper than further tuning.

**Pass when** repeated complete tours finish on fresh and disturbed worlds. Track tour failures separately from manual driving.

## Phase 8 — Gameplay · P2 · Low to medium cost

- [x] Preserve pushing, explosions, tricks, discoveries, racing and bowling. Improve feedback for project selection, skill forging, chapter completion and achievements.
- [x] Ensure optional challenges are discoverable and never gate essential résumé content.

**Pass when** free play remains rewarding and a recruiter can bypass every mini-game.

## Phase 9 — Verification · P0 · Throughout and final

- **Partial** Test normal and aggressive driving, boost, displaced props, reverse approaches, flips, water, out-of-order chapters, tour interruption and continued play after completion.
- **Partial** Compare baseline and final screenshots of destinations, boards, menus, teleports and tour stops at laptop and mobile sizes. Check keyboard, touch, controller where available and the accessible HTML route.
- **Partial** Check links, download, content consistency, credits, loading, frame rate, memory, browser errors and quality scaling against baseline. Run focused checks per change and build plus existing end-to-end suite at integration.
- [x] Record evidence, failures and unrun checks separately. Keep changes small, reuse prior evidence and avoid repeated full audits.

**Finish when** the three visitor journeys work, regressions are addressed and remaining limitations are explicit.
