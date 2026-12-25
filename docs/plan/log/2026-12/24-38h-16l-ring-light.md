# 38h-16l: the trapped bubble ring is lit by the light the dyed layer carries, and the satellites see the lamp's glow

Ships: 38h-16l, 38h-16m

The 12-23 films of the grey rings (38h-16j) still showed a black ring round every bubble at
zoom 1. 38h-16j greyed only the part of the ring where light leaves the meniscus too bent for
the lens. The band inside it is a different thing: there the lens's line of sight meets the
meniscus past the critical angle (in water, a wall tilted past 48.5°), is reflected whole, and
ends up travelling sideways inside the stack of glass and liquid, where total internal
reflection at the glass's outer faces keeps it. The plate drew that band as nothing: 0.000 of
the dye beside it in the lab.

Two real lights reach the lens along that reflected line, and both are now traced
(`meniscusLamp` in `src/lib/bubbleOptics.ts`, the same in the plate shader's `bubbleLight`):

- **The wall as a mirror.** Where the wall is nearly upright (the sine of its tilt past 0.912
  in water, 0.932 in oil) the reflected line leaves the bottom glass again and looks down at the
  condenser: it sees the lamp's stray glow from 0.943 and the bulb itself from 0.984. That is the
  thin bright line at a real bubble's outermost edge. It goes through `lampPass` like every
  other ray, weighted by the wall's Fresnel reflectance and filtered by the liquid it crosses.
  Under the Dark Field stop the same reflected line reads the ring light where it would read
  the lamp, so a bubble's outline carries that thread there too (`npm run darkfield` 13/13 ok
  with the change).
- **The layer's carried light.** Between 0.411 and 0.912 the line is trapped, and what it sees
  is the light the liquid layer itself carries sideways. Dye does not only absorb: a pigment
  sends part of what it takes from the beam off in other directions (India ink's single
  scattering albedo is about 0.16 at 633 nm; Di Ninni, Martelli and Zaccanti, Optics Express 18,
  2010), and of that scattered light the share `sqrt(1 - 1/n²)`, two thirds in water, is trapped
  in the stack the same way the line of sight is. `layerLight(x, n, haze)` is that carried
  light's brightness for a layer of dye depth `x`: the lamp's light within the lens's cone,
  times the albedo's share that stays guided (scattered again and again, hence the `1/(1 - ω·f)`),
  times how much of the lamp the dye took. Clear water scatters nothing, so its ring stays
  black, as a bubble in clear water's does.

Measured in the lab (Oil & Water's settings, red dye of depth 1.94, a bubble at zoom 4, green
channel; one `scratch` rig on both sides, then the check, so the black share below is this
entry's own measure and does not line up with the 12-23 table's):

| | before (174e724) | after |
| --- | --- | --- |
| trapped band, share of the dye beside it | 0.000 | 0.056 to 0.083 |
| trapped band, of 255 | 0.0 | 7.7 to 7.9 (the CPU twin gives 7.3 to 7.6) |
| pure black share of the bubble, zoom 4 | 0.028 | 0.000 |
| pure black share, zoom 3, three bubbles | 0.167, 0.100, 0.063 | 0.000, 0.000, 0.000 |
| darkest pixel over the ground, zoom 3 | 0.000 | 0.065, 0.063, 0.064 |
| darkest pixel over the ground, zoom 1 | 0.071, 0.076, 0.074 | 0.123, 0.129, 0.127 |
| clear water, trapped band | 0.000 | 0.000 to 0.001 |

The ring is still dark: the carried light tops out near 0.0008 of the lamp (10 of 255 on the
screen's curve) at a dye depth of about 0.8 and falls again in deeper dye, which absorbs what
it scatters. That is what a clean bright-field projector gives. Real footage's rings are
lighter mostly for another reason, the projector's own veiling glare and the room (38h-16t).

38h-16m: the satellites' splat (`src/gpu/wgsl/satellites.ts`) and the plate's edge pass
(`edgePass` in `plateTransmit.ts`) asked what a bent ray keeps of the bulb alone. Both ask
`lampPass` now (the WGSL is exported alone as `LAMP_PASS_WGSL`). On a speck the bulb's image
leaves the aperture where the ray is bent 1.9 aperture radii (0.546 of the speck's radius) and
the glow's at 3.36 (0.697): the band between went pure black and now keeps the glow.
`npm run satellites -- --part=rest`, bright field, 22 specks, of 255:

| radius | 0 | 0.15 | 0.3 | 0.45 | 0.6 | 0.75 | 0.9 | 1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| before | 250 | 227 | 182 | 112 | 6 | 7 | 7 | 97 |
| after | 250 | 227 | 184 | 116 | 32 | 8 | 12 | 103 |
| bulb alone (control) | | | | | 6.4 | 7.3 | | |

The law gives 27 at 0.6 (the lab's 32 carries the 6 every dark bin of that picture reads), and
the bin at 0.9 rose because the turned-back rays that graze the wall past 0.913 come back
inside the glow. The edge pass's projector branch is drawn by no path while the derived field
is on (it always is), so its change shows nowhere yet; see 38h-16u.

Checks: `npm run bubbleoptics -- --law` laws 16 (the mirror's geometry), 17 (the layer's light:
bounds, clear water, the albedo inside pigment ink's measured span) and 19 (one lamp for every
pass); `npm run bubbleoptics` law 18 reads the ring in the lab against the CPU twin (worst 7%
off) with a control whose dye scatters nothing (ring 0.00); `npm run satellites -- --part=rest`
reads the speck's band against the law with a control reading the bulb alone.

## Found
- **38h-16n** (M, open): one albedo (0.16, a carbon pigment's) stands for every colourant and
  every channel. A dissolved dye scatters far less (a share near 0.001 to 0.01), a pigment
  scatters most in its own pass band, and a fluorescent dye moves light between channels
  (rhodamine B in water re-emits 0.31 of what it absorbs, fluorescein up to 0.9). Give each
  colourant its own albedo per channel, and fluorescence its own term.
- **38h-16o** (M, open): the layer's light is a filled, uniform guide with isotropic scatter:
  the dye round the pocket is taken as the dye everywhere within a few gaps, and the guided
  light as even in angle. Trace it through the solver's dye instead (with 38h-18c), so a ring
  beside a dark pool differs from one beside a pale one.
- **38h-16p** (S, open): other menisci, drop edges and satellites also turn lamp light into the
  guide (and out of it); only the dye's scatter feeds it today.
- **38h-16q** (S, open): milk's haze does not reach the pocket: `milkScatter` is set only in
  `plate/layer0.ts`, so the bubble block reads 0 and a bubble in milk gets no layer light from
  the fat's scatter, the strongest scatterer on the plate.
- **38h-16r** (S, open): under the dark-field stop the layer's light is switched off with the
  bright field (the wall's mirror stays, and shows the ring light there in place of the lamp),
  and the dye-as-light ground has neither the layer's light nor the mirror. Both exist there in
  life (the stop does not block the guide).
- **38h-16s** (S, open): the dye's scattered light is also seen directly, as a faint veil over
  dyed liquid (about the scattered share times NA²/4n² of the lamp); only the trapped ring
  shows it today.
- **38h-16t** (M, open, the owner's call): the projector's veiling glare and the room's bounce.
  A projected show's contrast is a few hundred to one, which lifts every black on the screen to
  roughly 17 to 27 of 255: the likely main reason real footage never shows a pure black ring.
  It changes every look's blacks, so it is the owner's choice whether and how much.
- **38h-16u** (M, open): the slope loss the live projector path draws (`oplPupilLoss`) is a
  painted ramp with a clamp at 0.85, not the lamp's overlap with the aperture; replace it with
  `lampPass` of the bend on the screen's curve. It changes every look with Edge Relief, so it
  needs films and the owner's eyes. The projector branch of `edgePass` is drawn by no path.

## Notes
- **38h-16l**: shortcuts, named in `src/lib/bubbleOptics.ts`: the uniform filled guide and one
  albedo (38h-16n, 38h-16o), and `GUIDE_GAPS` as the guide's loss length (38h-18c).
- **38h-16l**: `npm run bubbleoptics` grew by law 18's two lab renders, from 10 min 36 s to
  14 min 44 s (main and the change timed on one cloud box), so its minutes in
  `scripts/checks.json` went from 10.6 to 14.8, and `driftrate` moved from lab30 to lab35 so
  that both parts stay under 18 (lab30 15.3, lab35 17.0).
- **38h-16m**: the satellites' rest part reads the band again in a lab built with the bulb alone:
  2 min 46 s to 3 min 50 s on the same box, its minutes 3.1 to 4.3 (lab32 13.4).
- **38h-16l**: `scripts/bubbleoptics.mjs` is 44.7 KB with this, past the 40 KB warning (31.8 KB before): its
  lab laws are the next to move to a module beside it, a pure move in its own PR.
- **38h-16i**: not started; it still waits on the owner's verdict on the grey rings films.
- **38h-16l**: the before and after film on the MacBook Pro waits in `docs/plan/needs/38h-16l-ring-film.md`.
