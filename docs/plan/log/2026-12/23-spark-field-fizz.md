# 59-18: sparks as real points, and loose bubbles

Ships: none

The second part of the looks we could reach with settings we have (the first: the mandalas and
Drifting Light, `23-kind-looks-mirrors-lumia.md`).

- **Spark Field** (`src/presetsKinds.ts`): sparks as points. Our two star looks, Stardust Collapse
  and Galaxy, are sprays of dye, and dye is a cloud. A point of light in a dish is glitter under a
  raking lamp, and no look had Glitter up over clear black glass. Glitter 1, the side lamp 0.85 and
  amber, no dye, a quarter of the lumia behind. The kick presses the glass, the snare curls the
  water, the hats lift the lamp.
- **Fizz**: loose bubbles (7 of the collected films; ours were a packed foam). Oil & Water's dish
  with Bubbles from 0.2 to 1, tipped to 0.4 so the air climbs, in ice, teal and ultramarine. On the
  house look's amber the small bubbles read as dirt.
- **Fizz is the one look past 0.2 of trapped air.** The owner found too many bubbles in the looks
  (2026-11-26), and `lookair` holds every look to that since. This one is made of air, for the kind
  of show asked for on 2026-12-23. The check names it alone (new line 3b) and still holds every
  other look to 0 or 0.2 (line 3 unchanged for them).
- `npm run kindlooks`: 10 lines to 13, four of them controls. `npm run lookair`: 7 lines to 8.
- **A random pick counts looks that share a liquid as one choice** (`src/lib/lookPick.ts`). Seven
  new entries at a full weight each doubled five liquids and took the moiré pack to 4.0% of picks,
  under `panel`'s floor of one in twenty-five. Looks on one liquid (a house look, its kind look, its
  video or stacked look) now weigh 1 between them, as a pack's looks do.
- Judged from stills only. How the sparks rush on a kick, and how the air climbs, waits for films
  on a real GPU.

Still open in 59-18 and 59-16, both needing a real GPU to judge: the full plate press (on stills
Lava Pop already presses the whole glass at Beat Squeeze 1, and a stronger press only left oil in
shards) and a better Lava Lamp (on stills its wax is thin worms, not round bodies).

## Found
- **59-35** (S, open): the still renderer (`scripts/lookstills-entry.ts`) still sprinkles dye by
  itself, the "ambient seeding" the app no longer does, so Spark Field's still had a pink
  streak the look never lays. Fixed here for the two looks on clean glass; the other cards keep it
  until they are all drawn again.
