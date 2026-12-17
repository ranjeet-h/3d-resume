# 3D résumé review · 17 December 2026

[Plan](../../GAME_RESUME_PLAN.md) · [Baseline and annotated map](../world-audit/README.md)

## What to try

1. [Leave spawn](opening.jpg) by holding forward. The new heading leads past the explosive shortcut. Turn toward the letters to play with the props. Keyboard steering eases in and releases quickly. High-speed steering assistance applies only to manual driving.
2. Take the map to [About](about.jpg), [Skills](skills.jpg), [Research](research.jpg) or [Hire Me](hire.jpg). Press E, use arrows to browse, F for available links and Escape to return. The board pauses while focused. Opening it counts toward reading progress. On a [narrow screen](phone-board.jpg), content reflows into a scrollable article.
3. Try Tour, Space to pause and a driving key to take over. Watch the destination label change from travel guidance to résumé details on arrival. The normal HUD includes a direct résumé link. The final card prioritises the PDF.

## Scope and evidence

| Plan | Outcome |
|---|---|
| 0–2 | Compared three departure angles. Selected +0.34 radians. A rendered straight drive reached approximately (55, 32) at normal height. Moved the starting sign and changed Skills and Hire Me parking. Kept the movable props, terrain and minigames. |
| 3–5 | All eight board pins selected their own prompt. The reader uses semantic text, a focused dialog, clickable controls, arrow keys and touch. Research links to the Narrator publication. Developer tools moved to Apps & Tools. The experience figure follows the supplied résumé. |
| 6–8 | Compared five [Impact parking](proof-parking.jpg) positions. Map and Proof now share the inland approach at (64.6, 32.1). The car settled on four wheels. The [tour](tour.jpg) frames destinations at arrival and restores tracking on departure. In reduced-render physics trials the 60 Hz run reached 7/7 without recovery. The 30 Hz run deliberately displaced the vehicle into water during the Proof leg. It recovered once, reached 7/7 and returned camera control. |
| 9 | Production build passed to a temporary directory. All five Playwright files passed across separate low-priority runs, totalling 36 tests. The earlier menu timeout was resolved by allowing the complete résumé suite to finish. |

## Verification details

| Playwright file | Passed | Coverage |
|---|---:|---|
| resume | 7 | Boot, driving, content, menu, map, credits and quality governor |
| mobile | 1 | Emulated phone intro and menu bounds |
| features | 14 | Forge, decals, route, links, skip, pause and takeover |
| visual | 13 | Boards, career, impact, bowling, chapter map and finale, with 53 screenshots generated |
| signboards | 1 | Reading pause, semantic content, buttons, keyboard activation, focus wrapping, Escape and achievement |

Checks ran serially with nice -n 19 and isolated Chrome sessions. The feature and visual suites used E2E_FAST=1 to shorten software-render waits. Assertions remained enabled. The results span several revisions. Final spot checks covered keyboard and touch reading, the Proof arrival, and the tour after subsequent refinements.

## Driving and interactions

On the same Career straight at 60 simulated steps per second, braking from 7.09 to 0.32 took 1.43 world units in both the original and edited builds. Both reversed successfully. After nine frames steering left and nine right from −90°, the car settled at −95.31° originally and −94.31° after tuning. This is one sample. A tight turn stalled near (29.69, 10.91) in both builds. There is no evidence of a smaller turning circle. Boost reached 10.06 in 24 frames. An inverted car righted itself on four wheels. Reset from water at (53, 56) returned to dry land near (55, 44).

At [Projects](projects-focus.jpg) and [Lab](lab-focus.jpg), E opened the existing carousel and Escape returned control. [Pad 4](project-pads.jpg) selected the fourth project. Browsing while parked kept the new selection. Check [forge feedback](forge.jpg) and the [early Summary](summary.jpg) separately from the completion card.

Emulated touch accelerated and steered, then released both inputs. A simulated standard controller opened About, turned a page, returned to driving and accelerated with steering. These checks exercise browser input handling without measuring physical device comfort.

## Final interaction checks

The original tour arrival at Hire Me left about 1.3 world units before the car stopped against scenery. After turning the parked vehicle toward the open lane, a reduced-render 60 Hz run reached 7/7 without recovery. Escape closed the finale and 68 forward steps moved the car from z = −12.09 to +1.34. Reverse and forward still worked. An earlier repeat needed one recovery at Proof. The route can vary.

Projects and Lab hide chapter banners during reading. With the last chapter triggered just before entering Projects, the finale stayed pending while the carousel was open. The first Escape left Projects and the finale appeared after the camera transition. The next Escape closed the finale. Shift+Tab wrapped to Keep exploring. Touch cancellation released both steering and acceleration. Pressing E at the oven forged one skill and displayed the category and progress.

## Résumé and performance

The HTML generator reserves Lab entries before deduplicating overlapping project lists. A regression check covers the empty Lab caught during review. The experience total follows the supplied résumé. The January 2021 start date alone cannot establish the exact amount of professional experience. Confirm before changing the 5.5-year figure. Treat weekly form users as audience size and the Node.js throughput as an approximate benchmark. Sixteen public GitHub links responded successfully. LinkedIn returned 999 and Zenodo 403 to automated checks. Their public availability remains unconfirmed.

One cold development run each at 768 × 432 in lite mode compared 23105f1 with the working tree before final refinements. Load events occurred at 2.75 and 2.83 seconds. Both reported 118 geometries and 37 textures. Both sampled about 60 animation callbacks per second over 2.2 seconds. JavaScript heap samples rose from 102 to 117 MiB. These snapshots include garbage collection variability and exclude GPU memory. Recheck over a longer session before drawing conclusions.

## Parking and tour follow-up

The eight board parking positions and the main chapter areas were tested with forward and reverse input. The following retest used 49 steps of input at 60 Hz with rendering suspended. Distances are horizontal world units. A short reverse is expected where the car parks with its back to scenery.

| Parking spot | Forward | Reverse | Why the heading changed |
|---|---:|---:|---|
| Skills | 8.3 | 3.1 | Forward travel previously stopped after 0.4 |
| Apps | 8.3 | 4.3 | Forward travel previously stopped after 4 |
| Side Projects | 7.6 | 2.4 | Reverse previously reached water |
| Projects | 8.3 | 8.2 | Both directions now stay on level ground |
| Bridge | 8.3 | 8.2 | Previously about 4.6 in both directions |

The opt-in parking test checks these five departures with 50 steps of forward input. On Career, starting at x = 24.5 and turning both ways from z = 5 and 15 reproduced the tight left stall at (29.69, 10.99). The vehicle contacted the fixed Projects structure. Reverse returned to (21.84, 9.77). Keep the structure and use the open approach.

Each tour leg started separately with a movable object from Projects positioned along its first segment. All six arrived, with no skipped waypoints and one recovery on the way to Hire Me. The first four legs displaced the object by 2.6–15.5 units. The last two barely moved it. A separate uninterrupted lite tour rendered at 640 × 360 with a 30 fps cap and reached all seven stops in about 117 seconds. It recovered once on the final leg. JavaScript heap samples ranged from 92 to 119 MiB. These measurements predate the artwork pass.

## Remaining review

No physical phone, physical gamepad, sustained thermal measurement or exhaustive collision sweep. Screenshots show individual moments and do not establish continuous frame rate. No new models, broad scenery reduction, replacement camera system or PDF rewrite. Build warnings include bundle size and dependency use of eval. Browser logs included GSAP target and Vite plugin warnings.
