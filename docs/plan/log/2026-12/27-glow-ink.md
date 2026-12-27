# A black light, and Glow Ink, the first night look
Ships: 62-1, 53-19b

The owner asked what would suit a dark club or a living room at night, beside the bright looks he loves
(2026-12-26). This is the first of a set (section 62): glowing threads in black water.

**The black light** (UV Lamp, 0 to 3) is a 365 nm tube over the dish. The plate already had measured spectra
for a few dyes in node (`inkSpectra.ts`, 53-19a) and no lamp to use them with. Now each of the plate's three
dyes is read as the fluorescent dye it stands for (rhodamine, fluorescein, a blue brightener), takes up the
lamp by its own absorption, gives back its own band of light, and swallows some of the glow of the dye above
it. A thin rhodamine thread is yellow-orange and a deep one red-orange because of that second step, not
because a colour was picked. At 0 no line of it runs and every look is what it was, to the byte.
**Dye Fade** (0 to 1) is the lamp bleaching what it lights, so a thread lasts a phrase of the music.

**The needle** is a new hand in the patch bay, on the desks and the phone: on a hit a wet needle is drawn once
across the dish, from a new side each time, leaving a thread and dragging the water with it.

| | |
|---|---|
| `npm run uvlamp`, the glow of a slab against the spectra | 14 of 14 lines |
| `npm run needle`, threads a hit, their width and colour, the fade, 30 against 60 frames a second | 22 of 22; four planted faults each go red |
| one thread at 30 fps against 60, before it was laid in 1/120 s pieces, and after | 22% apart, 0.0% |
| Glow Ink over twelve seconds of a made song | mean level 6 to 10% of white, mean light about 2% |

It keeps every music cord the other looks have. Kick Bloom is at 0, and the energy's swell pours a third of
the usual.

## Found

- **62-1c** (S, fixed here): `npm run lookstills -- --only <id>` ignored `--only` when it was the first argument (`i > 0`), made every
  look's still and removed the ones of hidden looks. Fixed here (`i >= 0`).
- **62-1d** (S, fixed here): `npm run lampzero` builds a plate without the lamp by editing the shader's text, and stopped at the two lines
  the black light joined. `lampcontrol.mjs` now knows that half of the guard is not the lamp's.
- **62-1e** (S, open): `keepFull` and the emergency seed drop in more dye than this look wants if the dish ever runs empty. Not seen
  in the runs here.

## Notes

- **47c**: the dyes, the lamp and the look are in; its halo (light scattered on the way out) is not, and is in 62-1b.
- **53-19b**: built with three bands, the solver's three dye channels, each reading as one named dye. If 18l-1a
  moves the plate to six bands, `blackLight.ts`'s `BAND_EDGES` is the one place that changes.
