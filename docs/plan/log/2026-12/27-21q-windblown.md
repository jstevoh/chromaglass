# 21q: Windblown, a look laid in brush strokes that the wind of the music moves

Ships: 21q

The owner asked for a look after some oil paintings, with wind and water in it: things that are rooted cannot move as much as
the water, there is slow movement and quick movement, and it need not be literal. It is a liquid light show and not a picture
of a field, so what the look takes from oil paint is its colours and its strokes.

**The paint.** Seven dyes, and eleven paints mixed from them the way a painter mixes a green, so the look follows the dyes when
they are changed. The plate is laid as about 1500 broad to narrow strokes along one sweep and then the rooted clumps, each a
handful of flicks from its foot. A stroke carries two paints, the grooves of its bristles and a ridge at its edge, and one lamp
from the side shows the ridges (`src/sim/paintLay.ts`).

**The wind** (`src/sim/windField.ts`, settings Wind and Wind Flutter, both 0 on every other look). The open paint is pushed by
slow gusts that cross the plate, and by a quick flutter. A clump is stems fixed at the foot: each is a sprung, damped rod
pushed by the same air, so it leans, comes back and lags the gust. Bass drives the gusts and the hats the flutter.
Measured by `npm run windblown`: the furthest stem leans 5.03% of the plate in the hardest wind and is back within 0.01% twelve
seconds after it drops; gusts alone hold no movement faster than 1.2 a second, flutter alone is 92% (stems) and 73% (open
paint) faster than that; on the solver the open paint has gone 1.10% of the plate where the rooted paint has gone 0.00%, and
the same paint with its roots taken out goes 1.41%.

**The brushwork** (`src/sim/brushwork.ts`, setting Brushwork). Liquid paint left alone goes soft: the strokes were gone from
the picture in a minute. So a fresh stroke of the look's own paint is laid over what is there, and what it covers is taken
away, so the plate holds as much dye as it began with (×1.02 after 1440 strokes).

- First version: 1.26 strokes a second, each drawn in 0.3 s. The owner found the quick streaks distracting. The head of a
  stroke crossed 1.07 plate widths a second. Now each takes 1.8 to 3.2 s and the fastest of forty crosses 0.20; the share of
  the picture that jumps more than 40 levels between two frames fell from 0.135% to 0.018%.
- At that rate four minutes still went to olive and slate (colourfulness 29.2 to 21.9, edges 48 to 21). The plate has to be
  painted over about once in three quarters of a minute. Now 24 strokes a second at full, about six at the look's setting,
  placed by a sequence that covers the plate evenly: colourfulness 29.5 to 28.4 over four minutes, edges 48.6 to about 33 in
  the first forty seconds and steady after.
- Open strokes are longer than a clump is wide and buried the clumps in three minutes, so they now lift where they would
  cross one. The clumps stand at four minutes.
- A dark blue ball the size of a clump fell in the middle at 83 s and at 230 s of the film. It was not the look's: every look
  carries the music's own hands (`lib/musicCords.ts`), and their thin cobalt pour saved itself up and let go as one drop. The
  look now has Sound Drive at 0, as Lava Lamp has, so those hands are silent and there to turn up; the wind and the brush do
  not ride it. Listen on the phone put Sound Drive at 0.5 on any look that had it at 0, which would have brought the ball
  back; it now leaves a look that is painted with a brush, and still raises the other fourteen looks that rest at 0
  (`driveOnListen`).
- A slow stroke is on show half drawn, and its head was sliced straight across: every still had a few hard-ended bars in it.
  A cell now fills over two and a half brush widths of the brush's travel, the middle ahead of the edges, so the end is round
  and wet. Neighbouring cells at the head differ by at most 0.05 of full cover, where the slice was 0.92.

- A review of the change found faults the harness could not see, since it called the wind and the brush by hand and the app
  has steps between: the look was blank when it was the first one opened, before the GPU was up; a look change carried the
  last look's brush on to the next plate; and the clumps froze where they leaned when the wind dropped to nothing. All three
  are fixed, and lines 12 to 14 of `npm run windblown` play the look through the app's own step.
- The high notes never made anything shiver. The look's cords named `treble` and `mid`, which the ear does not publish, so
  they read nothing; `npm run soundpatch` said so on the pull request, where the look's own harness had turned the flutter by
  hand. The flutter now rides the hats (0.14 at rest, 0.3 of the hats on top, where it stood at 0.22 whatever played), and
  the brush rides the snare alone, as it really did all along.
- Opening Variety did nothing to this look, as `npm run opening` said: its strokes never went through the map the other looks
  slide their blobs through. A stroke now takes the paint the map finds for its place, so the bands of colour bend from one
  opening to the next and the rooted clumps stay. As the brush repaints the plate the look's own arrangement comes back.
- Side Light now lights the dye's own surface and not the flat glass under it, which is what shows a brush stroke's ridges.
  Spark Field is the one other look that ships with it up: its still is the same to the byte before and after.
  Lava Pop's snare flashes the same lamp (38w-36, landed while this was in review). With the lamp held at the snare's full
  depth its glints are where they were, and each drop now has a shaded flank away from the lamp: the picture's mean moves by
  1.7 of 255 at most, one pixel by 38 at most.

**Shortcuts, said plainly.** The air does not feel the plants. Each stem bends in its first shape only. Paint a stroke covers is
gone, where on a canvas it would be underneath. The brush does not drag the liquid it crosses. A brush uses the dyes the look
was laid with.

The Galaxy lay moved to `src/sim/galaxyLay.ts` in the same change, a pure move: its plate is bit for bit what it was.

## Found
- **21q** (S, open): the Windblown look, its Wind, Wind Flutter, Brushwork and Side Gel settings, on the desks and the phone.
- **21q-2** (S, open): a dial for the direction the wind comes from. It blows one way today.
- **21q-3** (M, open): the brush drags the liquid it crosses, as a real one does. Today it only lays paint.
