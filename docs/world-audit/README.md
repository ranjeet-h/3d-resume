# World audit • 17 December 2026

Phase 0 review checkpoint for the [game plan](../../GAME_RESUME_PLAN.md). No game edits. Short keyboard trials in isolated Chrome at 768 × 432 with lite rendering. These are observations at one size, not device-wide tuning targets.

[Full map including circuit and bowling](world.png)

![Core routes and destinations](detail.jpg)

Cyan traces the planned tour, white diamonds mark respawns, white bars mark board widths and stems point out of the reading face. Green circles show 2.5-unit interaction radii. Pink and amber dots mark non-dynamic and dynamic collider centres respectively, filtered to heights between 0 and 4. Centres do not show full footprints. The base map supplies terrain and may omit runtime scenery. The stems indicate viewing direction, not verified clear sightlines.

## Review in priority order

1. **First drive.** From [spawn](spawn.jpg), hold Up for 1.4 seconds. Two independent fresh starts launched the car at approximately (48,42), height 2.8–2.9 compared with 1.1 at rest. See [first](first.jpg) and [independent trial](departure.jpg). Returning to the landing pose with props disturbed, the same input reached (56,42) at normal height [on repeat](repeat.jpg). Timing and physics vary. Keep the explosion. Test a small spawn heading adjustment toward the clear lane with the explosive shortcut still reachable. Avoid globally weakening physics based on this encounter.
2. **Projects and Lab approaches.** [Projects](projects.jpg) and [Lab](lab.jpg) spawn 3.6 and 4.2 units from the nearest prompt centre, outside the 2.5-unit trigger. In Projects, Up for 650 ms [exposed the prompt](bump.jpg) and Down for 850 ms [returned toward the start](reverse.jpg). No permanent blockage reproduced. The supplied focused views show useful arrows and card controls. Preserve the furniture and movable books. Try a subtle ground cue to each rug before changing colliders.
3. **Skills input conflict.** [Skills parking](board-skills.jpg) is 1.6 units from an existing interaction and 8.2 from its board. A new E prompt at that parking spot would overlap the existing range. Pilot About first. Give Skills a separate reading position and check the forge still wins at its own station.
4. **UI and framing.** Rapid visits left older notifications over [Impact](impactPlaza.jpg), [Hire Me](board-hire.jpg) and Lab. The top-left tracker and banner serve different purposes but look contradictory. Test replacing stale location messages on teleport and keeping the top of cards clear. Recheck after banners expire before moving landmarks. The impact respawn is close to the shoreline. Check reverse clearance first.
5. **Tour only.** [Separate tour start](tour.jpg) showed Journey text by Research with a lingering Skills notification. Present destination details on arrival. The recording at 02:18 shows water entry, but the short live test did not establish its cause. Preserve manual routes pending a separate full tour check.

## Spatial notes and limits

The road between Lab, Career and Projects feeds a bridge approach shared by several tour legs. Keep that junction clear of new fixed props. The southwest Apps and Side Projects spur and the western circuit approach lie outside the main cyan trail. Use existing pull-offs for optional reading before adding landmarks. At the waterfront the top priority is a recoverable exit.

Reviewed recording leads at 00:12, 00:53, 01:21, 01:53, 02:10, 02:18, 02:31 and 04:09. The recording shows a climb onto the plaza figures, not proof of a blocked approach. No new full tour, touch, controller, all-angle clearance or performance tests. The map does not model visibility through every tree or collider. Compare slow turns and braking on clear ground next, then retest the opening with the proposed heading. Keep changes reversible.
