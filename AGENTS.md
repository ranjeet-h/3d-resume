# Rules for AI agents working on this project

Read this before changing anything.

## Owner-approved changes: do not revert, undo or redesign them

The owner asked for and approved these on 17 December 2026. Keep them as they are unless the owner asks in chat to change one. A plan item, an audit finding, a failing test or your own design preference is not permission. If something here seems wrong or blocks your work, stop and ask.

**Sign boards** (`sources/Game/World/SignBoard.js`, `SignBoards.js`, `sources/style/boardReader.styl`)

- Built like the Lab board: wooden frame and title plank, link ribbon, dark card, arrow blocks on the sides and a wooden NEXT / PREV / OPEN / EXIT sign while reading.
- Reading happens **on the board in the world**. Do not bring back the dark full-screen popup on desktop. The HTML reader is only for screens up to 600px wide and for screen readers.
- Opening and changing page are animated: screen wipe, plank and ribbon flip, sounds.
- Arrows, ribbon and EXIT can be clicked.
- Enter, E and F open the page's link, or close when there is none. Esc closes. The gamepad cross button closes.
- Never move focus to a button while opening: Enter then clicks it and the board closes at once.

**Placement** (`sources/data/boards.js`, `sources/Game/World/ChapterGuide.js`), checked from the player camera so nothing runs through a board or covers its screen

| Object | x, z | Parking spot |
|---|---|---|
| More Work board | 2.5, 39.5 | 5, 42, rotation 0 |
| Skills board | 4.5, 26.7 | 7, 29.2, rotation 0 |
| Side Projects board | 3.5, 51.9 | 7.2, 54.2, rotation -π/4 |
| Hire Me board | 34.9, -14.4 | 36.76, -11.74 |
| "Start here" sign | 42.6, 34.8 | |

No board may stand on the race track, a road or the stepping-stone path. Check any new spot against `static/ui/map/map-day.png` as well as from the player camera.

The test `no prop stands inside a sign board` in `tests/e2e/features.spec.mjs` must keep passing. Do not weaken or delete tests to get around these rules.

## Working rules

- Do not commit or push unless the owner asks.
- The laptop overheats: one heavy job at a time, `nice -n 19` for builds and tests, close browsers and servers after each check, and leave the owner's own `pnpm dev` running.
