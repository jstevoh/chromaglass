# The native app's wall checks use the dawn.node the Mac already built

Ships: none

Three native items (13-native-1e, 1g, 1h-12) were taken as one batch before the rehearsal, inside
`npm run macshell`. No Mac was used: the always-on Mac was short of disk, and nothing below needed
one to write. So none of the three is shipped here.

13-native-1h-12, narrowed. The wall under the helper's plate and the covered show's plate launch read
dawn.node from `CG_DAWN_NODE` only, so a plain `npm run macshell` on a Mac that had already run
`mac/dawn/build.sh` left those lines out and said it had no dawn.node. `npm run macpack` already
looks in build.sh's output folder. The check now does too (`scripts/macshell-dawnnode.mjs`): a named
one still wins, the built one is set for those two parts only, and its build date is printed. Lines
that were skipped on such a Mac now run, so they can go red where nothing was said before. Core
checks: three new ones, on five known answers for the choice, on build.sh's own folder lines (red
with a second `OUT=` added), and on the variable as the lines see it (red when it is never set). What is left of the item: a Mac that never built one, such as the one that builds a pull
request (13-native-6b-14h).

## Found

- **13-native-1e** from the item's own numbers (the Air, 2026-11-29, ten seconds): presented 389 plus
  repeats 208 is 597 refreshes, so the wall's link ran at about 60 a second, not slower. Presented 389
  plus replaced-unseen 212 is the 600 frames received, and a frame is only replaced unseen when a
  second one lands before the next refresh. So yes: frames arriving in pairs inside one refresh is
  what loses them, with a repeat at the refresh they should have filled. 13-native-1h-2n met the same
  pattern on the plate-fed wall and gave it two waiting slots; the page-fed wall keeps one, on purpose
  (`native/metal/CGWallQueue.h`: a free-running producer faster than the wall would only gain delay).
  A next step, not tried: two slots for a page that is paced at the wall's own rate, read on a Mac
  for the pictures gained and the delay added. In releases the plate feeds the wall, so this path is
  the fallback there.
- **13-native-1g** by reading and not measured: the sizes seen, 960x540 and 640x360 for 1280x720, are
  exactly the governor's 0.75 and 0.5 stage shares (`stageLadder`, `src/lib/platform.ts`). The canvas
  is drawn at the rung's share of the asked size, the tap copies the canvas, and the wall keeps its own
  drawable and enlarges with MetalFX. So the render scale is not being taken for the wall's size. The
  line asks for the full size whatever rung the governor is on; whether it should is asked of the
  owner, and the line is unchanged until then.

## Notes

- **13-native-1e** the wall line now prints the link's refreshes a second beside repeats and dropped.
- **13-native-1g** the size line now prints the governor's rung (share and grid) after its ten seconds.
