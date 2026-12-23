# The upright phone's Draw screen lays its tools in a 4-column grid

Ships: 47f-9

Bringing Vortex Rings back (`VORTEX_ON_HOLD = false`) makes twelve tools on the remote's Draw
screen, and twelve `64 × 48` tiles with `4 px` gaps need `620 px` of vertical rail where a
`390 × 844` upright phone has `576 px` between its header (`128 px`) and the rail's foot above
the bottom bar (`136 px` + `4 px` top offset). In one column the twelfth tile would scroll past
the bottom bar.

On the upright phone (`!side`), `draw-tools` in `src/components/DrawScreen.tsx` is now a
`4`-column grid (`grid-cols-[repeat(4,64px)] gap-1`) anchored at `right-3` and `bottom: foot`
with no extra vertical padding (`268 × 152 px`), keeping `maxHeight: calc(100% - ${foot + 4}px)`
and `overflow-y-auto` as a safety bound on very short viewports. Sideways (`side`) and iPad
(`tablet`) layouts are unchanged, and `VORTEX_ON_HOLD` remains `true` (`56-1k`).

Geometry on a `390 × 844` upright phone (computed from the Tailwind classes; live Playwright
measurements in `npm run draw` are owed once the Mac deploy queue clears):
- `draw-tools`: `x = 110..378` (`268 px` wide), `y = 556..708` (`152 px` tall for both 11 and
  12 tools in 3 rows).
- Clearances: `8 px` above `draw-footer` (`716`), `54 px` right of `draw-dyes` (`x = 12..56`),
  `37.3 px` below a centered `16:9` wall (`358 × 201`, `y = 317..519`), and `3.75 px` below a
  centered `4:3` wall (`358 × 269`, `y = 284..552`).

## Notes
- **47f-9**: `draw-tools` now holds 11 or 12 tools in a `4 × 3` grid without scrolling or
  overlapping the wall, dye rail, header, or footer. `VORTEX_ON_HOLD` stays `true` until the
  owner reopens `56-1k`.
