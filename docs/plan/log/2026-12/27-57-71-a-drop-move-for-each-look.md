# 57-71: a drop move for each look, the map and the menu
Ships: none

The owner asked (2026-12-27) for a wider menu of things that happen by themselves at a song's drop, matched to what
each look is already doing. This entry is the map of what a drop does today and the menu that follows from it. No
code: the scaffold is being built with Lava Pop's surge as its first row (57-70 and 57-70a, in that piece's own
entry), and every other row is filed below for Antigravity, each waiting on a check (`docs/plan/needs/57-71-drop-move-checks.md`).

What a drop heard live does today, read from the code:

| What | Where | Which looks |
|---|---|---|
| The rock's throw on the next beat, then a wide swing for a bar | `src/lib/rockStyles.ts` | looks with Plate Rock up (about 12) |
| The drop's breath, blown along the throw | `src/lib/airSong.ts` | Comet River, Aurora Borealis, Solar Flare, Embers |
| A swell with the stage's opening move (pour, burst, dyes or drain) | `src/lib/scenePacing.ts` | only a running sequence with Pacing and Follow the Song up |
| Nothing at the drop itself (the section only sets its pace) | `src/engine/frame/stepEvolve.ts` | Evolve |

So about sixty looks do nothing of their own at a drop, the two things that exist are the same two on every look
that has them, and there is no control that names what a look does. (`src/lib/songShows.ts` has a list of actions
for a mapped song's sections, which is a hand-built show and stays as it is.)

The shape, agreed with the surge's piece so there is one system: a look names one move in a setting, `dropMove`
(default `none`, today's picture), beside `dropAmount` (0 to 2, default 1). The moves are rows of a table in
`src/lib/dropMoves.ts`. Each is a hand doing one real thing to the dish, either a throw (up fast, gone in about a
bar) or a hold (up over a beat, held while the section stays loud, let go at a breakdown or after some bars), and
its level is scaled by the drop's own strength (0.3 to 1). The rock's throw and the air stay as they are and play
on top. One picker, "At the Drop", sits beside Rock Style on the desk and the phone.

The menu, by what the dish already holds:

| Move | What the hand does, and the physics | Kind | Looks |
|---|---|---|---|
| Surge (57-70a) | takes the cover glass's weight and adds liquid at the rim: the gap opens and the pool runs faster by the gap squared | hold | Lava Pop first |
| Fizz (57-71) | opens the air stones full for a bar: gas through a porous stone goes with the pressure behind it | throw | Fizz, Foam Cells, Splodascope, Clock Glass, Edge Light |
| Soap (57-72) | one large drop of soap: the surface tension falls there and the film runs outward from it | throw | Soapy Mess, Mushy Mushy, Louche, Foam Light, Milk Marble, Soap Film, Solar Flare |
| Pour (57-73) | a fresh pour of the look's next colour where the pool is thinnest | throw | Poster 1969, Crowd Plate, Roy, Galaxy, Acid Trip, Stardust Collapse, Cyberpunk, Tide Pool, Classical Vibe |
| Magnet (57-74) | brings the magnet up under the dish: past the critical field the spikes stand, and they grow with it | hold | Magnet Garden, Ferro Paint, Ferro Drop |
| Quicken (57-75) | warms the dish under a chemical clock: the reaction's waves run faster in a warmer dish | hold | Chemical Clock, Turing Print |
| Heat (57-76) | turns the lamp under the dish up: warm oil is thinner and the convection quickens | hold | Jellyfish Bloom, Velvet Underground, Neon Coral Reef, Microscopic Chaos |
| Glow (57-77) | one stirring stroke through glowing water: shear wakes the glow, which then has to recharge | throw | Night Sea, Glow Ink |
| Gust (57-78) | holds the wind up across the paint | hold | Windblown |
| Drip (57-79) | lets one drop fall from a height into the pool: the crater, the crown and the ring | throw | Macro Bead, Cell Bloom, Lace Run, Saffron Lace |
| Seed (57-80) | drops a fresh crystal into the water glass: a new tube grows from it | throw | Chemical Garden |

Mandalas take their house look's move (`npm run kindlooks` holds them to its hands already). Left with no move on
purpose: Bass Drop and Red Cabbage (the real slosh is theirs), the four air looks beyond what they have, Lava Lamp
(kept out of shows), Vortex Rings (on hold), and the looks that are not a dish of liquid (cut gels, moiré, video,
stacked). Not on the menu at all: a zoom, a turn of the kaleidoscope, a flash of the lamp, a spin of the whole
plate. Each moves or flashes the whole picture with the sound, which the owner ruled out.

The cost, from the liquid's timer (52-13a-8): a step costs cells times substeps and the plate's fastest face sets
the substeps, so Surge, Heat and Gust, which make the liquid faster, ask for more of them just when the song is
loudest. Each of those rows prints its substeps before and during the move and fails over twice; Oil and Water
(86 substeps with music already) gets no faster move until substeps go by tile (52-13a-11). Fizz pays in the
air's bookkeeping, a quarter of a Classic step. The other rows cost little.

## Found
- **57-71** (S, open): **Fizz at the drop.** A row `fizz` in `src/lib/dropMoves.ts`: for a bar the look's air stones (`src/lib/airStone.ts`) run at full flow times the level, then fall back. On Fizz, Foam Cells, Splodascope, Clock Glass and Edge Light. Check: bubbles born in the bar after a full drop at least three times the bar before, and more after a full drop than a faint one.
- **57-72** (S, open): **Soap at the drop.** A row `soap`: one drop of soap, as large as the level, laid where the look's snare soap lands (57-21) or at the middle. On Soapy Mess, Mushy Mushy, Louche, Foam Light, Milk Marble, Soap Film and Solar Flare. Check: the colour's front travels at least twice as far in a bar as one snare drop sends it (`npm run soapdrop` reads 2.4 mm on Soapy Mess), and the soap is spent again four bars on.
- **57-73** (S, open): **Pour at the drop.** A row `pour`: one pour of the look's next colour, sized by the level, where the pool is thinnest, through the same pour `src/lib/scenePacing.ts` opens a swell with. It stands down while a sequence with Follow the Song up is running, so a drop is poured once. On Poster 1969, Crowd Plate, Roy, Galaxy, Acid Trip, Stardust Collapse, Cyberpunk, Tide Pool and Classical Vibe. Check: new dye on the plate after a full drop, more than after a faint one, and after eight drops in a row the dish no more than a tenth deeper than it began.
- **57-74** (S, open): **Magnet at the drop.** A row `magnet`, a hold: the magnet comes up under the dish (`magnetHeight` down, the field at the liquid up by the level) and goes back at the release. On Magnet Garden, Ferro Paint and Ferro Drop. Check: the spikes' height in the hold at least 1.3 times the bar before, back within 15% two bars after the breakdown.
- **57-75** (M, open): **Quicken at the drop.** A row `quicken`, a hold: the dish under a chemical clock is warmed, and the reaction's rate follows the liquid's temperature as a real one does, so its waves run faster. Read first whether `bzReaction`'s rate takes the heat field today; if not, that is the build. On Chemical Clock and Turing Print. Check: the wave fronts' speed in the hold at least 1.3 times the bar before, and the same count of waves again four bars after the release.
- **57-76** (M, open): **Heat at the drop.** A row `heat`, a hold: the lamp under the dish turned up by the level, the oil thinner as it warms. On Jellyfish Bloom, Velvet Underground, Neon Coral Reef and Microscopic Chaos. Check: the liquid's mean speed in the hold at least 1.3 times the bar before; substeps printed, red over twice.
- **57-77** (S, open): **Glow at the drop.** A row `glow`: one stirring stroke across the plate's widest glowing water, as fast as the level; the shear lights it (`glowShear`) and it then recharges (`glowRecharge`). On Night Sea and Glow Ink. Check: the lit area in the bar after at least twice the bar before, and a second drop six seconds on lights less than the first.
- **57-78** (S, open): **Gust at the drop.** A row `gust`, a hold: `wind` held up by the level over the paint. On Windblown. Check: the paint's speed along the wind in the hold at least 1.3 times the bar before; substeps printed, red over twice.
- **57-79** (S, open): **Drip at the drop.** A row `drip`: one drop let fall from a height into the pool (`src/lib/dropImpact.ts`), its volume by the level. On Macro Bead, Cell Bloom, Lace Run and Saffron Lace. Check: the ring it leaves at least 1.5 times as wide after a full drop as a faint one; eight in a row leave the dish no more than a tenth deeper.
- **57-80** (S, open): **Seed at the drop.** A row `seed`: one fresh crystal dropped into the water glass at a free place. On Chemical Garden. Check: a new tube from that place within four bars, and no more than one crystal a drop.
- **57-81** (S, open): **Auto.** `autoDropMove(settings)` in `src/lib/dropMoves.ts`, and "Auto" in the picker: for a look that names no move (the owner's own, a saved one) it reads the dish: a magnet up gives Magnet, a chemical clock Quicken, water glass Seed, glowing water Glow, many bubbles Fizz, soap Soap, wind Gust, a cover glass Surge, a macro lens Drip, otherwise Pour. Check: for every built-in look, Auto gives the move its preset names, or the check's table says why not.
- **57-82** (S, open, an idea): **a dash of vinegar on Red Cabbage.** The indicator turns colour with acid: at the drop a dash goes in at one place and the colour change spreads from it. Read first whether the look carries the acid as a field.
- **57-83** (S, open, an idea): a look names a second move, taken by the second drop of a song, so two drops in one song do not look the same.
