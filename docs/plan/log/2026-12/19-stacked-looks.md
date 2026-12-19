# 16a-palette, 16a-hold, 16a-stacks: two looks stacked on two plates

Ships: 16a-palette, 16a-hold, 16a-stacks

The owner sent a hybrid analog/digital liquid show that layers two themes and asked for two
presets on two plates, stacked. The back plate's own look (16a, #231) and the Mixer (§51)
already do this; six pairings were filmed on the Mac app (front + back, Two Projectors,
the palette lock off), and the filming found three things in the way, fixed here:

- **16a-palette.** A palette lock coloured both plates, so every stack was one palette.
  The back plate with a look of its own now keeps that look's dyes, for its harmony and its
  areas (`engine/palette.ts`, `engine/lay.ts`, `engine/acts.ts`); the lock still colours the
  front. `npm run backplate` (34 lines, four new).
- **16a-hold.** A one-plate look's Go reset Layers to 1, Blend to screen and Two Projectors
  off under a held back look (the stage kept two plates, the settings did not).
  `lib/stackedLook.ts` `keepStack` keeps the stack's keys while a back look is held.
- **16a-stacks.** Two stacked presets (`presetsStacked.ts`): Ferro Paint over Quasicrystal
  Garden and Lava Lamp over Moiré Star, the best two of the six filmed. Go on one sends its
  front and, in the same fade, its back look (`app/useLookFades.ts`); the next look's Go
  takes the stack's back off with it. Layers 2, Blend multiply, Two Projectors on. Each is in
  the moiré pack (its back is a moiré look), so a locked pack stays locked behind it, and
  rides the beat as its front look does (`presetsBeat.ts` PRESS_ONLY).

## Found

- **16a-palette** (S): a palette lock coloured both plates; the back plate with a look of its
  own now keeps that look's dyes, and the lock colours the front alone.
- **16a-hold** (S): a one-plate look's Go reset Layers, Blend and Two Projectors under a held
  back look; `keepStack` keeps them while the back look is held.
- **16a-stacks** (S): two stacked presets, Ferro Paint over Quasicrystal Garden and Lava Lamp
  over Moiré Star, whose Go sends the front and the back look in one fade.
- **16a-stacks-a** (S, open): deck mode's Go uses the back plate for its crossfade, so a
  stacked look played in deck mode shows its front alone.
- **16a-stacks-b** (S, open): Revert after a stacked look leaves its back look on.
- **16a-stacks-c** (S, open): two bright looks stacked under Two Projectors blow out
  pink-white (Macro Bead over Cyberpunk Neon); a stack wants a dark-ground look over a lighter
  one. A Stack page in the looks browser could say so.
- **16a-stacks-d** (S, open): Randomise (useLucky) does not go through the look fades, so
  rolling off a stacked look seems to leave its back look on plate 1. Nothing measures it yet.
- **16a-remote** (S, open): the remote has no To Back Plate. The phone has it (PhoneStage).
  The back plate's own look was filmed on the Mac 2026-12-19, six pairings.
