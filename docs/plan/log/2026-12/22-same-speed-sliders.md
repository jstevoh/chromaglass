# 35d-2 reversed: every slider and knob draws the same bare track

Ships: none

The owner: "the sliders are different for speed: fix that. The sliders should all be the same."
Six pace controls (Speed, Evolve Speed, Gel Speed, Chase, Kaleido Spin, Moire Spin) drew a snail
and a hare beside the track (`PaceTrack` in `src/components/ui/Pace.tsx`, PLAN 35d) and beside
the knob's dial (`Knob` in `src/components/ui/index.tsx`). They made those sliders unlike their
neighbours three ways: about 40 px of the row went to the animals, so the track was shorter and
its ends and thumb travel no longer lined up with the slider above or below; the spins' middle
snail made the row taller; and the animals lit up at the ends.

Changed: `PaceTrack` now hands every key straight back as its children except Lamp Warmth, which
keeps its bulb (it shows a colour temperature, not a pace; PLAN 35e). `Snail`, `Hare`, the
`size` prop, `PACE_KEYS` and `paceOf` are gone (only these files used them). Desk, Settings,
remote and phone all route through `PaceTrack`, so all four change together. Speed's cubed
travel (`curveOf`, `src/lib/midi.ts`) is kept: it is how the slider feels, not how it looks.

Check: `npm run clearleft`'s `pace` line asked the remote to draw the animals too; it now asks
the reverse, and reads every file under `src/components`, not only the five that drew them: no
pace picture (`<Snail`, `<Hare`, a tortoise, a rabbit, their emoji), no `data-pace` and no
`paceOf` or `PACE_KEYS` anywhere; `Pace.tsx` exports only `PaceTrack`; `PaceTrack` names no key
but `lampWarmth`, hands every other key back as its children, and draws only the bulb and its
divs; all four surfaces still route through it. Red on main's source, green here.

## Found

- **35d** A source grep cannot measure layout. A browser check that lays out the desk's and the
  phone's slider rows and compares each pace track's width and its thumb's travel with its
  neighbours' would test the owner's words themselves ("all the same"), not their cause.
- **35d** Found on the way, the same on main (e6b3e61) as here: `npm run phone` stops at the
  Magnet tool's tap (phone.mjs:309, "element is outside of the viewport") and reads portrait's
  plate at 66% against its 67% bar. Not this change: both runs print the same lines before it.

## Notes

- **35d-2** The remote's snail-and-hare item is closed by reversal, not by building it: the owner
  asked on 2026-12-22 for every slider to be the same, so no control draws the animals now.
  `docs/judging.md` 77 item 2 now says the pace controls look like every other.
