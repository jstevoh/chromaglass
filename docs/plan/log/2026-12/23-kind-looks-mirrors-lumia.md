# 59-18: four mandalas and a soft drifting light

Ships: none

The owner asked (2026-12-23) for a look for every kind of light show visual, from sorting 359
collected films and our own looks. This is the first part of the ones we can reach with settings
we have: kaleidoscopes (50 of the films, one look of ours) and soft drifting light (33 films, no
look on its own).

- **Iron, Bead, Pop and Lace Mandala** (`src/presetsKinds.ts`): Ferro Paint, Splodascope, Lava Pop
  and Saffron Lace behind a six or eight way mirror. Each is its house look copied after every other
  pass, so its liquid, cords and pace are that look's and follow it. The mirror turns once in 83 to
  167 s and never with the music.
- **Drifting Light**: the lumia at 0.9 (the mids bring it to full) on an bare black glass, for slow music and seated rooms.
  The old look called Lumia was retired as a muddy fog (28i-5), its light behind three areas of dye;
  this one
  lays no dye and pours none. Two faint veils were tried first and drew as a grey disc over the light.
- Kaleido Zoom, from stills of the real solver and plate shader: at 0.6 to 0.7 a mandala was one
  star or one ring with nothing round it (Clock Glass, Milk Marbling, Lava Pop); from 0.9 there are
  two or three rings of different shapes.
- `npm run kindlooks` (node, 10 lines, three of them controls). `npm run lookair` now knows a mandala
  has its house look's air.
- The stills were drawn with Dawn in Node on Mesa's software Vulkan. `npm run lookstills` loses its
  device in a cloud session's Chromium (the GPU process exits with code 11 at the plate's draw).

The rest of 59-18 (opened by PR #1996, not on main yet): sparks, loose bubbles, the full press and Lava
Lamp come next.

## Found
- **59-22** (S, open): `npm run lookstills` cannot draw in a cloud session: Chromium's GPU process
  crashes at the plate's draw. The same entry under Dawn in Node (`webgpu` 0.6.2, `mesa-vulkan-drivers`,
  an unlimited stack) draws every look, about 40 s the first time and less after. Give the script that way.
- **59-23** (S, open): the mirror's control stops at 8 folds and the shader takes 12. A 12-way Saffron
  Lace was the finest of the stills.
