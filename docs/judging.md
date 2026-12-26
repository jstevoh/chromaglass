# Things that need your eyes and a real GPU

Everything in this file was changed on evidence that a sandbox can produce —
arithmetic, kernels, deterministic simulations — and none of it has been seen on
a machine that renders the plate at sixty frames a second. This is how to judge
each one in about a minute, and how to put it back if you disagree.

The sandbox this was built in rasterises in software at two or three frames a
second. That is enough to prove a kernel and useless for judging a look, so
the first four are the decisions where my evidence stops and yours starts. The
last two were measured on an M4 on frozen frames, and they are still taste.

## 1. The reconstruction filter — the one I care about

Every read of the dye went through a cubic B-spline sitting under a comment that
said Catmull-Rom. B-spline does not pass through its samples: at a texel centre
its weights are (1, 4, 1)/6, so every fetch returned a blurred neighbourhood
instead of the value in the cell. About six tenths of a cell of low-pass over
the whole plate, before anything else got a chance to soften it.

```
?filter=bspline      the old one, for comparison
```

Load the plate, let it fill, then add and remove that parameter. If the new one
does not look sharper, the whole premise of the blur work is wrong and I want to
know.

## 2. Beads at 0.18 rather than 0

The plate is oil on water and the reference for the look is a dish of it —
hundreds of small dark-rimmed droplets. `beads` shipped at zero, so thirty of
the thirty-two presets had none and the only hard edges on those plates were
whatever the dye happened to make.

```
?set=beads=0         back to none
?set=beads=0.5       further than I went
```

This is a taste change across thirty looks, not a measurement. It is the one on
this list most likely to be wrong.

## 3. Sharpness, still at zero

The anti-diffusion pass had a real bug — its gate was read per channel, so where
one dye met another at the same thickness it read zero and cancelled itself,
which is the one boundary the pass exists for. Fixed. Turning it *on* did not
follow: three arms at one frame time on Fillmore gave edge fractions of 8.7,
8.3 and 8.5 percent at 0, a half and full, which is flat.

```
?set=sharpness=0.5   what the fixed pass does
?set=sharpness=1     as far as it goes
```

Watch a shallow dish for a minute at 1. The failure mode the old note warns
about is pale terraces growing out of a smooth wash.

## 4. The hosted grid ceiling, now 512²

Hosted capped at 384². The governor already measures the real frame interval and
steps down within seconds, so the cap was a safety net written as a ceiling —
and a machine that can hold 512² was rendering cells nearly three screen pixels
wide on a 1080p projector.

```
?sim=384             what hosted used to give you
?sim=512             what it gives you now
?sim=768             local only, for reference
```

If a first visit on your slowest machine stutters before the governor catches
it, the cap goes back.

## 5. Light through the dye, at half

The plate used to draw each dye as one colour at any thickness, so a thin wash
and a thick pool differed only in opacity. Light Through Dye (Lamp & Light) puts
the lamp through the dye instead: a thin wash goes pale, a thick pool deep, and
two dyes on top of each other go darker. It is at 0.5 in every look. At 1 a dense
blue goes nearly black and Galaxy loses a third of its brightness, and 0.5 is where
the depth arrived without that.

```
?set=transmission=0     the flat glow it replaced
?set=transmission=1     the whole effect
```

This changes every look, which is why it is here.

## 6. The display's neighbourhood, worked out per texel

The normal, the interface line and the gooey blur used to be worked out around
every screen pixel, about sixty-five reads a pixel a plate. They are now worked
out once per texel and interpolated, which on a frozen classic frame at 3x takes
the frame from 43 ms to 18. On frozen frames the two paths come out within one
8-bit step on most looks, with a few boundary pixels a few steps apart.

```
?derived=0              the per-pixel path, for comparison
```

If a highlight or an interface line looks faceted, softer or shifted with it
on, that is the thing to report.

## 7. Drops, not rings

`beadDrops` (Settings, Show, under Oil Beads; MIDI-learnable) turns the beads from
dark-rimmed lenses into drops of colour: each takes a dye from the look's palette,
is a lens over what is under it (see below), presses flat against
its neighbours, and keeps a smaller drop it swallowed visible inside it for
fifteen to thirty-five seconds. It ships at zero everywhere, so nothing changes
until you ask. `npm run drops` measures the field and the mask; the lab
photographed the shading on software WebGPU, which cannot say whether it looks
like oil or like sweets.

```
?set=beads=0.8;beadDrops=1       Fillmore's field, all drops
?set=beads=0.8;beadDrops=0.5     half way: rings taking on colour
```

Three things to look at. Whether a crowd reads as liquid or as candy:
after your "very cartoon like", the beads and drops were matched to
photographs and then to the optics of a projector, and you chose both. On the
plate each drop is drawn as a projector throws it: its middle upright and as
bright as the plate, and dark round its edge where the curve bends the light
out of the lens, the outer three tenths of a droplet and a hair round a big
pool. Zoom into the closeup and it is drawn as a camera sees it: a small drop
shows the plate round it upside down, a big one is flat on top, a thin dark
line at the contact. No highlight in either. How dark the edge is comes from
one number, the projector's effective aperture (NA 0.25 in `plate.ts`); the
bare lens of an overhead projector (0.08) blacks out two thirds of every
droplet, which is how the physics reads but was a field of black doughnuts in
the lab, so tell me if the edges want to be heavier or lighter. A narrower
gap (a press, or the plate's curve) flattens every drop and thins every edge,
since the gap sets where a ball becomes a pool: Clock Glass, whose glasses bow
apart in the middle, now has rounder drops there and thin-edged pools near its
rim. Zooming in, the drops change from the projector's to the camera's near
1.45x, all at once over a few hundredths of the zoom; say if that reads as a
jump. The closeup's lens is measured with the closeup's own paint
detail (cells, lacing, relief) turned off, since that is laid over the whole
frame; with it on, whether a drop still reads as a lens is for your eye. This changes the rings in every look
that has beads, not only the drops. And the frame time: the drops' mask
is drawn a pixel at a time on the main thread: about 15 ms for the crowd of
about 530 with droplets and curved walls (11 to 12 with straight ones), against 6.7 ms for the 330 without them and the
rings' canvas at 3.9, in the sandbox's Chromium. If
`frameMs` climbs with it on, that is the number to report.

Merges now take time. Two drops that run together become an oval along the
line they met on and round off in a time that goes as the cube of their size
(half a second for a four-cell drop, a few frames for a two-cell one). That
constant (`MERGE_TAU_S` in `beads.ts`) is chosen, not measured: real oil under
glass rounds in milliseconds at these sizes, too quick to see, so say if the
ovals linger too long or not long enough. In the closeup the camera's lens
was written for round drops; in the lab's picture of a freshly merged oval
(merged-drops-stretched.png in the project's files) the view through it came
out as two bright lobes side by side until it rounds, so say if a drawn-out
drop's lens reads wrong.

New drops are now born at log-normal sizes, the law for a shaken emulsion
(`dropRadius` in `beads.ts`). The plate holds the same amount of oil and the
same biggest and smallest drops as before; what changes is that most drops
are near one size, about a cell and a quarter, where before the smallest
size was the commonest: there are about half as many of the smallest drops. It is a small change and may not
show at a glance. Look for whether a crowded plate reads as one emulsion
with a typical drop, or as too even, too much the same size; the spread
(`DROP_SIGMA`, 0.7) is already at the wide end of what the research gives.

## 8. The closeup's cells, riding the paint

At about 6x the closeup's drawn cells and lacing used to shake: they slid by
the flow times the frame's own measured time, and a browser's frames are never
quite equal. They now slide on a clock the solver's steps advance by exactly as
far as they move the dye, so on steady paint they should sit still at any
zoom. They also now go at the paint's speed: before, at the default Speed they
lagged at about a quarter of it on a 60 Hz screen and half on 120 Hz, and on
fast looks raced ahead of it several times over. A faster pour now cycles its
cells faster; at the default Advection they breathe at the pace they did.
The plate's own cells at 1x are untouched, and now slide in over the first
notches of the zoom instead of jumping when it leaves 1x.

Push in to 6x and past on a filled plate, with and without music. What to
report: any shimmer still there; whether cells now stretch or smear more in a
swirl, since keeping up with the paint means about four times the slide they
had at the default Speed on a 60 Hz screen; and on fast, changing paint
whether the cells hop. The solver keeps its velocity in half float, and on the fastest paint a
changing flow crossing one of its steps can still hop the cells by about a
frame's travel (`npm run cellride` prints it); if that shows, the fixes are a
full-float velocity or shorter-lived cells when zoomed in.

## 9. Bubbles as air pockets

The bubbles were drawn as a camera with a front light sees a soap bubble: a
bright crescent, a white highlight, film colour round the rim. The research on
bubbles and drops found that a bubble between a projector's glasses is none of
that. It is a pocket of air, and its curved edge bends the lamp's light three
times as hard as an oil drop does, out of the projection lens. So on the plate
a small bubble is now a dark disc round a pin-point of light, and a big one a
clear, flat window edged in a dark band about two cells wide, narrower when
the glasses are pressed. No highlight unless the second lamp is on, and no
film colour at the default Iridescence; the looks that set it higher (0.6,
0.9) still get a soap film over the window. Below the default the plate's
bubbles have none at all, so on the plate Iridescence now does something only
from a quarter up (the closeup's bubbles still use the whole range). Zoom into the closeup and the
bubbles are the camera's again, shine and film as before, changing over near
1.45x as the drops do. `npm run airlens` measures it on one bubble.

```
?set=bubbles=0.6              any look, bubbles on
```

Three things to look at. Whether a field of small bubbles reads as air in
liquid or as pepper: the physics says small ones are nearly black, and that
is how air reads in footage of real projected shows, but the same effective
aperture as the drops sets how dark (`AIR_DARK` and `DROP_NA` in `plate.ts`),
so say if they want to be lighter. Whether the big bubbles' band reads as an
edge or as a cartoon outline; its inner edge is sharp to a pixel, as a
focused projector draws it. And on a pressed plate, the band is drawn two or
three pixels (at 3x) wider than the gap says, since it is then thinner than
the air field can place (`npm run airlens` prints it). This changes the
bubbles in every look that has them.

## 10. Maze Detail, and Ferro Maze at 0.5

The Labyrinth's fingers can now be up to three times finer (Maze Detail), and
Ferro Maze uses 0.5, about half the old finger width. It has only been seen in
the lab, on software WebGPU at 512². Two things to look at. On the hosted site
(512²), Ferro Maze and Maze Detail pushed to the top: past about 0.6 the
slider does nothing there, and right at that point some half-formed fingers
draw as brown film rather than black. On a local run (768² or 1024²), the
full range: whether the finest maze stays black and solid, with no grid
printed through it, since the maze's force per cell is strongest there and
`npm run maze` only measures 512². What to report: the setting where it
starts to look like the references, and any shimmer or brown haze.

## 11. Film Physics

The film colour (Thin Film, and the bubbles' Iridescence) can now be a real
soap film's instead of a rainbow (research item 8; `lib/filmTable.ts`). It
is 0 by default, so nothing changes until it is turned up.

```
?set=thinFilm=1;iridescence=0.9;filmPhysics=1;bubbles=0.6
```

Three things to look at. In the closeup, whether a bubble's gold-to-olive
film (film-bubble.png in the project's files, bottom right) reads as soap or
as dirty; the rainbow was never grey and a real film often is. On the
plate, the projected bubbles lose their film almost entirely, a pale grey
window with a faint blue: that is what a projector throws through a film,
so say whether the plate's Iridescence should keep a rainbow anyway (the
setting can be left below 1 for a mix). And on Thin Film looks, whether the
dye's thin edges show the black film and the straw and purple bands, or
wash out; the film's thickness is read from the dye amount and does not
drift with time as the rainbow's hue did.

## 12. Ferro Paint's colour pushed by the black

Pushes Dye (Ferrofluid, under Phase Edge) is on full in Ferro Paint:
where the black grows the colour leaves, and it packs as a bright line along
the black's edges instead of sitting still under it. Seen only in the lab,
on software WebGPU at 256². Two things to look at: whether the packed edge
reads as the references' colour pushed into cells, or as a coloured outline
drawn round the black; and, on a look with a lot of ferrofluid poured on
dye, whether colour visibly seeps out of a pool for the first seconds.

```
?set=phaseDisplace=0    the black over still colour, as before
```

## 10. No grating over the dye at 2.8x

Red Cabbage at 2.8x drew a fine blue and white lattice over the violet: a
checkerboard one grid cell across, seen along its diagonal, which the dye kept
because a look with no diffusion had nothing to take it out and the closeup
stretches thin dye's contrast about ten times. The dye now loses that one
pattern (`dampGrid`, 5% of it left after a second) on the old plate (Thin Gap
off). On a thin gap, where every look opens, the pass is retired (PLAN 18a-8b,
2026-11-27): since 18a-8 the thin flow's faces are its state, so the flow lays
no checkerboard to ride into the colour, and on the lab's pressed plate the
band reads the same with the pass forced on or off (`npm run grating`
section 7). What to look at there is the same: no lattice at 2.8x, and the
finest diagonal wisps a touch crisper than before (texture four cells across
now keeps 99% over a second, not 82%). Measured only in the lab (`npm run
grating`), which never drew the lattice itself: the app's frames cannot be
read on software WebGPU. Two things to look at, on Red Cabbage and one other
look with no diffusion (Diffusion Rate at 0), at 2.8x and above:
whether the lattice is gone, including on dye that has sat still for a minute;
and whether the finest diagonal wisps look softer than they did (texture four
cells across keeps 81% over a second, so a slow softening of the very finest
diagonal detail is the price, if there is one to see). And the cost: the pass
is new work on every step of those looks, not yet timed on a real GPU.
`npm run stages` (or `?stages`) times each stage, `dye grid` among them; its
milliseconds on Red Cabbage at your usual grid are the number to report.

## 13. The Mixer

The Mixer (the Perform desk's Mixer button, Settings → Mixer, the phone's
Mix button) orders the LED ring, both plates, the film and the logo, and
grades each. The lab measures that each move changes only where that
source is and that each grade does what it says (`npm run mixer`); it
cannot say whether the choices are the useful ones. Three things to look
at, with a film and a logo loaded on a two-plate look: the film moved
under the back plate (does it read as the film *between* the glasses, or
just as a dimmer film?); the LED ring raised above the front plate (a beam
screened over the plate, the plate lit by the plain lamp: is that a look
you would use, or should the beam go over the film too by default?); and
whether 0–200% is the right travel for brightness, contrast and
saturation on a projector, or too much at the top.

The gel wheel and the lumia are rows too (PLAN.md §11 step 2). Two more
things to look at: the gel raised over the front plate, a filter on the lens
that multiplies the picture by its colour at the same density as over the
lamp (is 1.5 the right gain there, or does it burn the dye out?), and the
lumia raised over the front plate, a beam screened over the dye (does it
read as a second projector, or as fog?).

Each row but the front plate has a blend now (PLAN.md §11 step 3): Own (the
way it always came in), Screen, Add, Multiply and Key, in the row's Grade
drawer. The lab holds each to its formula; what it cannot say is whether the
key's edge (a row's dark dropping out between luma 0.18 and 0.36, where Film
Key starts, and on the film at Film Key itself) is the right place on a real film, and whether Add over a
bright plate blows out too soon to be useful on a projector.

Each row has a take button and a fade time in bars now (PLAN.md §11 step 4).
`npm run rowfade` holds the curve and `npm run phone` watches the front plate
walk out on a phone; what neither can say is how a two-bar fade of a real
film looks on the wall at 60 fps (is smoothstep's slow start read as a late
start on a projector?), and whether a film filmed with the tool (`film.yml`,
by hand) coming in from a pad shows no hard cut in its motion table.

## 14. Oil & Water as two bodies

Oil & Water now pours oil as bodies that keep their own colour (Oil Bodies,
roadmap §I): amber oil drops round up on teal water, merge when they touch,
and carry their colour when they move, and teal does not creep into them.
Seen only in the lab on software WebGPU (`npm run bodies`); the app's frames
cannot be read there. Things to look at, on Oil & Water:

- whether the drops read as oil on water, bodies with an edge, or as
  coloured blobs drawn on top;
- whether their rims are clean or show a fine radial hatching where the flow
  shears them (the lab showed a faint one);
- two drops that have just merged: in the lab a faint seam where their
  rims met stays inside the body for a few seconds before it fades; say
  whether it reads as two oils blending or as a line drawn inside;
- dragging a finger through a drop: it should go with the finger and keep
  its colour;
- after a few minutes of pouring: the pours stop adding oil once the bodies
  cover about a third of the plate, and you should see that as the plate
  filling, not as the oil stopping at an odd moment.

Every look with Oil Tension (Oil on Water among them) also has the rebuilt
surface tension: a drop rounds in about a second and should no longer go
dark inside. Say if Oil on Water looks different from before in any other way.

```
?set=oilBodies=0      Oil & Water as it was, one dye
```

And the cost: the bodies add several passes to every step of that one look,
not yet timed on a real GPU. `npm run stages` (or `?stages`) times each stage;
`bodies` and `advect dye` on Oil & Water are the numbers to report.

---

## 15. A press goes down round and lifts into fingers

Fingering used to draw its spokes while the glass went down; now the press
goes down round and the spokes come as it lifts (`npm run lift` measures it
in the lab). Worth looking at:

- the Press tool held on Fillmore East, 1969, then let go: a round disc with
  a bright rim while held, and fingers running in from the rim over about a
  second once the hand is off;
- two fingers on the phone with the Press, one let go while the other
  holds: the one let go should lift into fingers where it was;
- Beat Squeeze, new: until now it never reached the plate (its press landed
  a fraction of a cell off the grid), so every look with music playing
  changes. On Fillmore East, 1969 and on a default look with the band
  playing (Sound → Simulated), each kick should press the big dish, the dye
  spreading out in a ring and settling back within half a second, with
  at most a faint ripple at the rim as it lets go (the big sunburst is still
  a hand's); the middle of the dish should
  never go flat black. Too faint, too strong, or the plate pumping instead
  of breathing are all worth a word (PLAN §10 step 4);
- Crowd Plate with someone standing still and then walking off.

```
?set=fingering=0      the press as a plain round squeeze, no fingers at all
```

## 16. The iPhone app, and switching it to the laptop's remote

The app (PLAN.md §12) is the website's build inside a Capacitor shell. It has
never run on a phone: CI only compiles it for the simulator. On the Mac, with
Xcode 26 and the iPhone plugged in, `npm run ios` builds the site, copies it
into the app and opens Xcode; pick the phone, sign with your Apple ID (a free
one is enough for your own phone) and press Run. Worth looking at:

- the plate as it played in Safari: same looks, fingers, frame rate. The app
  starts on the website's quality ladder (512² at most), not the laptop's;
- the microphone: Sound → Mic asks once, the plate hears the room, and music
  still comes out of the speaker, not the earpiece, while the mic is on;
- the screen does not dim or lock mid-set, and the status bar stays hidden;
- More › Laptop remote, with `npm run remote` running on the laptop: paste
  the Phone line it printed (or type the laptop's address and the key). iOS
  asks once to find devices on the local network; say yes. The remote
  should say Linked and drive the laptop's show. Play here goes back to the
  plate; More › Laptop remote again goes straight back to the same laptop;
- Record: known not to save yet (PLAN §12 step 5).

On an iPad (built for it since 2026-12-25; CI opens it on a simulator and keeps
the picture, but no iPad has run it):

- it fills the screen in all four directions, not a phone-sized window with
  black around it;
- Laptop remote, in the bar along the bottom, lists the show on the Mac by name within a few seconds.
  Tap it, type the key once, and it says Linked; close the app, open it again,
  and the same tap goes straight in with no key;
- ten minutes on the remote with no touch: the screen has not dimmed or locked.
  Back on the home screen it locks as it always did;
- strokes that start or end at each edge, the bottom one above all: the first
  swipe only draws, and the app stays. Four and five fingers together still
  belong to iPadOS until Settings › Multitasking & Gestures turns them off.

## 17. The back plate's own look

PLAN.md §16a. On the desk, cue a look with two plates in mind (Oil & Water on
the front, say), press Go, then cue a different one (Boiling Point, Ferro
Paint) and press **To Back Plate**. Worth looking at:

- over the fade, the back plate's liquid changes how it moves and what colour
  it pours while the front keeps its own; nothing cuts, and the front does not
  thin or re-lay;
- the Mixer's Back Plate row says "On" and the look's name; grading it and
  moving it in the stack behave as before;
- a Go on the front (and a cut from the preset strip) leaves the back plate on
  its look;
- **Follow Front** fades the back plate back into the front's twin; on a
  one-plate front look the back plate goes when that fade lands;
- the same from the phone: the looks sheet's Back plate switch, then a look;
- whether two looks on two plates read as two projectors or as a muddle is
  the judgement this is for.

---

## 16. The Magnet pulls a pool out in fingers

A pool bigger than the spikes' reach used to stay a round blob past them
under the Magnet tool: on Magnet Garden what it pushed out thinned to a grey
the plate does not draw. Now, on the looks with a Labyrinth, the edge goes out in black fingers round the magnet,
the sunflower in the references (PLAN §9i; `npm run fingers` measures it in the
lab). Worth looking at:

- pour a big pool on Ferro Paint, Ferro Maze and Magnet Garden and hold the
  Magnet over it for five seconds: spikes in the middle, thin black fingers
  with round tips running out all round, each about as wide as the gaps;
- drop ferrofluid on Classic and do the same: it should gather under the
  magnet as before, with spikes and no fingers (PLAN §9o);
- let go: the fingers should stay where they are and slowly round off, not
  spring back into a disc;
- the same with two fingers on the phone, one over each of two pools;
- on Magnet Garden, drag the Magnet slowly: the pool should still follow it
  (PLAN §9l).

```
?set=ferroLabyrinth=0.8   what Magnet Garden's own field adds to the hand's
```

---

## 17. Blow and Finger move the ferrofluid

They used to leave it where it was (PLAN §9n; `npm run ferrohands` measures
the carry in the lab). Worth looking at, on Magnet Garden or Ferro Paint:

- a Finger drawn through a pool drags a tongue of ferrofluid along with the
  dye, and the pool closes behind it;
- Blow held over a pool opens a hole under it; moved across, even slowly, it
  pushes a tongue of ferrofluid ahead of it and does not leave a row of holes;
- with Automation on, the ferrofluid stays put between hands (only a hand
  carries it);
- the same on the phone, with a finger on Finger or Blow; a finger on the
  Magnet is still a magnet.

## 18. The Press on oil (PLAN 15d)

A press used to push the colour out of an oil body and leave the oil where it was,
clear, with a ring of the body's colour in the water round it. Now the oil goes with
its colour, out onto the same ring, and the colour goes straight out from where it was
under the palm instead of evenly round the whole ring.

On Oil & Water (Oil Bodies on):

- press and hold on a body: the body should thin under the palm and its colour and
  its oil go out together, the ring amber where the body was, teal where the water was;
- press with the palm half over a body's edge: the oil and its colour should go out
  on the body's side only, and the water's side stay the water's colour;
- press near a corner: nothing should vanish at the edge;
- on Classic (no Oil Bodies), a press should still clear a ring the way it did, now
  going straight out: a stripe under the palm should come out as a stripe, not a smear
  round the whole ring. Say if the old even ring looked better.

## 19. Thin Gap: the plate as a thin layer of liquid (PLAN 18a)

Every look moves by a speed clamp: whatever pushes the liquid, it is cut back to
one small speed at the end of the step, so a push lasts one frame. Thin Gap
(Settings → Squish Plate, under Depth Drag) replaces the clamp with the drag of two
glasses a few millimetres apart: a push lasts as long as the liquid and the gap say.
It is off in every look, and nothing changes until you turn it on. `?set=thinGap=1`
turns it on for a page load.

On Classic, then Oil & Water, then a look with a Plate Shape:

- turn it on: the plate should keep moving the way the look moves, not freeze or
  race. The first time in a show it takes a few seconds to switch (its pipelines are
  built then, off the frame), and there should be no stop while it does. Say if the look's stirring now reads as too strong or too weak;
- Finger through the colour at Thickness 0 (water), 0.45 (the default, a light oil)
  and 1 (glycerine): in water the liquid should keep sliding for a second or two
  after the finger stops; at 1 it should stop the moment the finger does;
- Press and hold, then let go: the colour should be pushed out by the press and drawn
  back in when the glass lifts, and under the press the colour should pale (less
  liquid between the glasses there) and come back as it lifts. At the dish's edge the
  liquid should go out of the dish, not bunch up against it;
- on a look with Plate Shape up: where the glasses are tight, the colour should
  move slower than where they are open;
- the frame time with it on and off: measured on the Mac GPU (`npm run stages`, 2026-10-07, PLAN 18a-11):
  At 768²:
  - Thin Gap off: 31.7 ms a solver step across both layers (16.5 ms Layer 0, 15.2 ms Layer 1), 20.4 steps/s, 50.4 ms/frame.
  - Thin Gap on: 67.8 ms a solver step (51.1 ms Layer 0, 16.7 ms Layer 1), 11.4 steps/s, 90.6 ms/frame.
    Thin Gap projection (~7.1 ms/layer) costs about the same as the incompressibility projection it replaces (~6.7 ms/layer). The difference is Layer 0's conservative height-advected dye transport (36.1 ms vs 1.3 ms).
  At 512² (the hosted grid ceiling):
  - Thin Gap on (steps=60): 19.7 ms a solver step (12.7 ms Layer 0, 7.0 ms Layer 1), 32.8 steps/s, 33.4 ms/frame (30 fps).
  - Thin Gap on with H2b (steps=30): 14.95 ms a solver step, 27.5 steps/s (92% speed), 19.2 ms/frame (52 fps).
  Thin Gap runs smoothly on the hosted ceiling and requires no look turned off;
- the same on the phone (Settings → Squish Plate → Thin Gap), and a MIDI pad
  learned to it.

---

## 19. A held Drop with Drop Height up drops six times a second, not every step

The held Drop's clock stayed at zero on frames of one solver step each, so with
Drop Height up it let go of a splashing drop on every step (sixty a second at the
display's rate) until a frame happened to owe two. It now drops as the finger lands
and then every tenth step. Only Bass Drop (Drop Height 0.9) and Boiling Point (0.7)
ship with it up, so those two look different under a held Drop now:

- hold the Drop still on each for two seconds: a beat of separate drops, each with
  its own splash and ring, where it was a near-continuous gush;
- the pool should be about a tenth of what it used to be for the same hold. Say if
  the old gush was the look you wanted on either, and it can be a setting instead.

## 20. The fingering push taken out (PLAN §0)

Classic drew stripes a few cells across over its pools, and after a while red dots
in a lattice with labyrinths between them. It was a push, set by Polarity, that
moved the dye along its own slope by a slow noise, and ran diffusion backwards
through the inside of every pool. It is gone, on every look.

On Classic, and on Velvet Underground on the iPhone (where it drew a fine
crosshatch pinned to the grid), and one other look with Polarity up and Blob
Surface Tension low (which made the push strongest):

- leave it for ten minutes or more: no stripes, dots or labyrinths inside the
  pools, and the plate should hold its dye rather than thin out;
- watch a pool's edge: the slow pushing out and drawing back the push added is
  gone. Say whether you miss it; real fingering, from a lift or a pour, is the
  plan's next step for it, not a noise;
- the Finger through a pool: it should carry the dye and not seem to add any.

## 21. A projector picks its source

PLAN.md §16b. With a projector (or a second window) on, open Settings,
Mapping, add two rectangles side by side, and set one's Source to **Front** and
the other's to **Back**, on a two-plate look (Classic). Worth looking at:

- each rectangle carries one plate, and the two are the same liquid, turned
  opposite ways, moving together;
- **Film** on a surface with a film playing shows the film alone, graded as
  the Mixer's film row is, with none of the plate's liquid in it;
- the logo is on the front plate's projector and not the back's;
- grading a row in the Mixer (the back plate's brightness, say) changes that
  plate on its own projector as on the wall; the dimmer and a blackout take
  every projector down;
- the frame time with two or three sources on against one (`chromaglassDebug()`,
  `webgpu.timings`: `plate`, `plate front`, `plate back`, `plate film`);
- whether two plates on two projectors, overlapping on a wall, read as a light
  show's two projectors is the judgement this is for (16c makes their overlap add).

## 22. Colour between the domes

The Magnet's domes used to stand in a dark amber film (PLAN §9f; `npm run
domes` measures it in the lab). Worth looking at, on Magnet Garden with the
Magnet pressed under a pool:

- the gaps between the domes show the dye's own colour, not a brown film;
  they are still narrow near the middle of the pool (PLAN §9t);
- no seam or grid in the dye where the pool was, and the dye does not fade
  under the pool over a minute of holding;
- the same with a finger held on the Magnet on the phone.

---

## 23. The Press on the ferrofluid (PLAN 15d)

A press on a pool of ferrofluid used to turn it a brownish grey under the palm and
leave it the size it was. Now, with Thin Gap on (Settings → Squish Plate → Thin Gap),
a pool pressed between the glasses stays black and spreads, the way a drop of paint
does between two plates, and draws back to its own size when the glass lifts. With
Thin Gap off nothing has changed.

On Ferro Paint, then Magnet Garden, with Thin Gap on:

- press and hold on a pool: it should spread out under the palm, black all the way,
  not grey, and stay spread while you hold;
- let go: it should shrink back to about the pool it was over the next second;
- press a pool with a ragged edge, at the default Thickness: its edge should push
  out into the clear liquid in fingers rather than a smooth round front (the
  ferrofluid is thinner than the default liquid). At Thickness 0 (water) the same
  press should spread it rounder. Say if either is too weak to see;
- hold the Magnet under a pool and press over it: the pool should still answer the
  magnet, more slowly where the glass is down. The spikes under the palm do not yet
  flatten (they should; PLAN 15d's open items);
- with Thin Gap on, the ferrofluid now has its own viscosity in the gap, so the pool
  answers the magnet faster at the default Thickness (about four times) and slower in
  water (about five times). Say if either feels wrong for the liquid it is in;
- the frame time with Thin Gap on, in a ferrofluid look (`?debug`,
  `status.frameMs`): the ferrofluid's carry now runs six substeps under Thin Gap
  where it ran fewer before, plus one small pass. Say if the governor steps down;
- the same on the phone: Thin Gap on the settings sheet, a finger on the Press.

## 24. Beams, and tiles with no seam

PLAN.md §16c. In Settings, Mapping, two rectangles overlapping by a fifth,
both with Light on **Add**:

- one on **Front** and one on **Back**: where they cross is brighter, both
  plates at once, and reads as two beams meeting;
- both on **Wall**, each showing its own slice (Its own slice): the join
  should vanish, no brighter band and no darker one, and the picture carries
  on across it;
- a little Edge on each: the outer edges soften and the join stays invisible;
- whether the overlap of two plates is a light show's overlap is the
  judgement this is for.

## 24. The ferrofluid stands up in domes (PLAN 9t)

Under the hand's Magnet the ferrofluid used to pack into a black disc studded with
drawn-on spikes. Now the pool stands up into separate black domes with the colour
showing between them, because the plate keeps the ferrofluid's volume under the
magnet rather than its area: a dome rising takes its liquid from round it.

On Magnet Garden, then Ferro Paint:

- hold the Magnet still under a pool for four seconds: the pool should part into
  round black domes, about a fingertip apart on the projection, the dish's colour
  between them, a white point on the top of each. Say if they come out as bars or
  worms instead, or in a cross along the screen's axes;
- the domes start about a second and a half after the magnet arrives. A real pool
  stands up faster: say if the wait reads as wrong (PLAN 9t-4);
- let go, or turn the Magnet's strength down: the domes should sink back over a
  second or two. Held long enough to part the layer to the glass, they leave puddles
  that join slowly rather than one pool at once; say if that reads as wrong;
- move the Magnet slowly: the domes ahead of it rise as it arrives, those it leaves
  sink back. They do not slide along with it (the magnet's pull is not in the film
  yet, 9t-2);
- a big pool (Magnet Garden's pour) under the Magnet: domes in the middle, the
  fingers past them at its edge (9i), as many as before the domes (in the lab
  9/12/9/5 on the fingers check's circles, against 12/9/9/3 before). Say if the
  pool's middle reads as a patch cut out of it, a ring round the domes where the
  fingering starts;
- the Magnet no longer draws the fixed ring lattice of stars over the pool (the grid
  the owner saw during shows): the domes are the liquid's own, wherever it stands;
- the frame time with the Magnet held (`?debug`, `status.frameMs`), and on the
  phone with three fingers on the Magnet: each finger runs its own patch of the
  film (9t-6). Say if the governor steps down;
- the same on the phone: each finger on the Magnet raises its own domes.

---

## 25. The Magnet: it moves only the ferrofluid that is there, and its Size (PLAN 9x, 9y)

On Classic (a look with no ferrofluid), desk and phone:

- pick the Magnet (M, or its button): the plate should not change at all;
- touch and hold on the bare plate: nothing should appear. The Magnet brings no
  ferrofluid (the owner: "it should only work on ferrofluid that is already
  there");
- pick the Ferrofluid bottle and drop some with the Dropper, then pick the Magnet
  and hold it over the drops: they should stand up into spikes; drag, and they
  should come with you;
- right-click the Magnet on the desk (or tap it twice on the phone) and move
  Size: a small magnet raises a few spikes under the fingertip, a big one a wide
  hedgehog and pulls more gently from further off. Say whether the range is right
  at both ends;
- a pool still reads as a black disc with domes round its rim, not domes with
  colour between them. That is the standing-domes work (PLAN 9t), not this.

---

## 26. The Mac app, on the Mac and on a projector

The app (`desktop/`, PLAN.md §13 step 1) is the website's build and the show
server in one Electron app. CI opens the packed app on its Mac runner and
measures it (`npm run desktop`): offline, a lit plate, OSC, a projector with
no click (a stand-in second screen), and quitting. What only a real Mac with
a real projector can say. Get it from Actions → *Mac app* → *Run workflow*,
or `npm run mac-app`; `desktop/README.md` has the first-launch steps.

- Wi-Fi off before opening it: the show opens and plays, and the music
  shelf plays its songs;
- the plate at 60 fps against the same look in Chrome (`?debug`'s
  `frameMs`): the app is the same Chromium, so a difference is a finding;
- a projector plugged in *before* opening: the show is on it in full screen
  with no title bar and no click. Unplug and plug back in: it comes back.
  Settings → Wall → Ask: the chip is back, and Auto again sends it;
- the laptop window covered by another app, and minimised: the wall keeps
  moving, and the sound still moves it;
- Show → Show Server Details…: the phone's address works, the key is the same
  after quitting and reopening, and a phone linked before the restart
  relinks by itself;
- OSC from Resolume or TouchDesigner to UDP 9000, and Art-Net if the rig is
  there;
- the MIDI controller: works with no prompt;
- the lid closed with the projector as the only screen: the show stays up;
- the projector's full screen is macOS's own. With System Settings → Desktop
  & Dock → "Displays have separate Spaces" off, a full-screen window takes
  every display, so the laptop's screen may go black too. Say which it is on
  your Mac; if it does, the app should use a borderless window over the
  projector's screen instead.

## 27. Roy, 1963: the plate printed as a comic (PLAN 21)

Pick Roy, 1963 (a Light show look). The picture should read as a Lichtenstein
panel: flat red, yellow and blue on white, a black line round every solid shape
and where two colours meet, and the pale washes round the shapes as even dots.

- are the dots the right size on the wall (32 rows down the picture), and the line
  heavy enough? Say if either wants to be bigger or smaller;
- does it hold up moving: do the dots sit still while the colour slides under them,
  and does the line stay a line, not a flicker, as the shapes move and merge;
- Ben-Day Dots (Settings → Look) from 0 to 100 % on Roy, and on Classic: is there a
  point between where it looks better than either end;
- zoom in to 2.8x: the dots stay the size they were (PLAN 21c). Say if you want
  them to grow with the zoom, as the accidental ones did.

## 28. Spinning the dish (PLAN 22)

Nothing on the laptop has seen the dish spun with the liquid lagging behind it: the
lab measured the swirl (`npm run dish`), not the picture. On the Mac:

- the Spin tool (N): drag round the middle. The glass should go round with the
  pointer, coast when you let go and stop when you hold still. On Classic (thick)
  the picture should follow almost at once; on a thin look (Viscosity thin) the
  liquid should visibly trail the glass for a couple of seconds, then catch up;
- press (P) and hold with a spinning dish: the liquid under the palm should go round
  with the glass while the rest lags, a whirl round the palm;
- on Oil & Water, spun: the oil bodies should go round with the glass and the water
  between them lag, and after a while of spinning hard (Spin Rate 30 or more), the
  heavy dye should creep outward and the oil in;
- Auto Spin at Rate 6: a slow, even turn; Reverse Spin turns it back through a stop,
  not a jump;
- Auto Spin at Tempo, 16 beats a turn, with music: the dish should turn once every
  four bars and stay with the music; a flick with the Spin tool knocks it off and
  it should come back to the beat within a bar or two, not settle somewhere new;
- the phone: the Spin tool with one finger round the middle, and Auto Spin on the
  Play sheet; the remote: the Spin pad, and the Auto Spin and Spin Rate sliders.

- the look's own turning on the same dish (PLAN 22h): flick a thin look (Galaxy,
  Acid Trip, or any look with Viscosity thin) with the Spin pad or a flick on the
  phone's Play sheet: the glass goes round at once but the picture should stay put
  for a moment and catch up over about three seconds; on Classic (thick) it goes with
  the glass. Then play music on the nine thin looks with music routed to rotation
  (Galaxy, Cyberpunk, Acid Trip, Timbre Shifter, Boiling Point, Aurora Borealis, Solar
  Flare, Fractal Dream, Stardust Collapse) against the last deploy before this one:
  their sway is now through the water (within 2° of where it was) and the swirl runs
  while they play. Say if any of them reads worse, and whether the frame rate dropped.

- the look's motor without its stir (PLAN 22j): the Rotation Speed dial used to stir
  the middle of the plate round as well as turning the dish, a swirl fastest at the
  centre and still at the rim, so the middle wound itself into a spiral. The stir is
  gone: a dish turning steadily drags its liquid round with it and then nothing in
  the liquid moves against anything else. Each look's dial was turned up so its dish
  turns the liquid in view about as fast as the stir did, but now the whole picture
  goes round together, rim included. Against the last deploy before this one, watch
  the ones that moved most: Acid Trip (a turn every 20 s now), Cyberpunk and Stardust
  Collapse (about a minute), Boiling Point, Timbre Shifter, Solar Flare, Fractal Dream
  (three to five minutes), and Galaxy and Classic, which turned so slowly the change
  is mostly the spiral that is no longer wound. Say which ones lost something they
  need: a real way to wind the middle against the rim is a second, smaller glass
  turned against the dish (PLAN 22l). Quiet bars no longer turn a music look's dish
  backwards (the band's sway still does when it is playing).

Say if the lag is too long or too short to read as a liquid, and whether the swirl a
press makes is visible or wants more.

```
?set=spinAuto=1;spinRpm=12     a dish turning at 12 rev/min, anticlockwise
?set=spinAuto=2;spinBeats=8    a turn every 8 beats of the music
```

---

---

## 29. Blow's wind (PLAN 15c)

The Blow drawn across the plate used to wipe a trail out of the colour. Now it
pushes the colour along and keeps it. On Classic, with a pool laid:

- draw the Blow slowly through the pool: a tongue of colour should be pushed ahead
  of the hand and pile up where it stopped, with no dark trail behind it;
- stop and hold: the straw's bubble should start within about a sixth of a second (a
  little later on a machine drawing under 20 frames a second), a drag should no longer
  leave a string of small straw bubbles behind it, and a drag should not start with a
  bubble where it was pressed;
- on the phone, hold one finger (the straw) and drag a second across the colour: the
  second pushes it; hold the second still and it should blow a small clear ring;
- on Oil & Water, blow across a body: the oil and its colour should go together.

Say if the wind now reads as too strong or too weak next to the Finger.

---

## 30. The Press draws the liquid back when you let go (Thin Gap, PLAN 18a), in every look

With Thin Gap on, the Press no longer moves the colour out to a ring by hand: the
glass bends into a bowl under the palm, the liquid it squeezes out carries the
colour and the oil with it, and when you let go the glass comes back up in about a
second and a half (half way, at the default Press Lift) and draws them back in.
Thin Gap is on in every look since PLAN 18a-every (#248, the owner's pick of 2026-10-03),
and in looks you saved before it. To see the old plate beside it, turn it off with
Settings → Squish Plate → Thin Gap, `?set=thinGap=0`, or on the phone on the
Press's own Amount (tap Press twice).

On Classic, then Oil & Water (Oil Bodies), then the look you play most, then the
rest of the looks you play, since every look now moves the thin-gap way and none
has been seen at 60 fps like this:

- press and hold for a second, then let go: the colour under the palm should go out
  in a smooth ring and come back in as the glass lifts, most of the way within a
  few seconds. Say if the return is too slow or too fast; Press Lift sets it (on the
  phone, "Press · glass lifts");
- on Oil & Water, the oil should go out and come back with its colour, not leave it
  behind;
- press near the dish's edge: what goes over the rim should come back over it;
- with Fingering up: the lift still breaks into the spokes, now only as the glass
  opening along them (the colour is drawn in by the flow, not pushed);
- the frame time while pressing (below): the colour's carry runs in up to 33 short
  substeps for the few steps the glass is closing fastest, and in one otherwise;
- a small pool right under the middle of the palm now spreads only a little while
  held (as a film between closing glasses does: about 2.5 times wider at a sixth of
  the gap), where the old plate threw it out to a ring; say if the press reads as
  too weak;
- every look, not only the Press: a push now lasts as long as the liquid and the gap
  say, and the rim is open, so each look's drift and stirring may read differently.
  Name any look that feels wrong, and whether it is better with Thin Gap off;
- the opening, from a cold start (a new browser profile): the show now builds the
  thin gap's pipelines before its first frame moves (PLAN 18a), so say if it opens
  noticeably later than before;
- a look you saved before this should open with Thin Gap on; one you save with it
  off should stay off.

## 31. The lamp through the dye (Lamp Ground, PLAN 18b)

Settings → Lamp & Light → **Lamp Ground** (also MIDI, the desks, the remote and the
phone's Looks sheet). At 0, as every look ships, the dye glows on black as it always
has. At 1 the lamp under the dish shines up through it, as a projector does: clear
liquid is the lamp's white, two dyes over each other darken where they cross, a deep
pool goes saturated and then dark, a gel or the LED ring under the glass shows
through the dye, and the back plate is a second filter in the light. It turns the
picture over, so it is a choice per look, not a fix: the pale lace of the reference
still (PLAN 20) can only show on it. Please say:

- ~~which looks you want on the lamp ground~~ **answered by rule (#262, PLAN 18b-1)**: eleven
  looks ship on the lamp (Timbre Shifter, Microscopic Chaos, Poster 1969, Fillmore East
  1969, Crowd Plate, Milk Marbling, Red Cabbage, Chemical Clock, Home Movie, Clock
  Glass, and Sensual Laboratory, which you found washed out on black); the gallery page linked from #262 has every look on both grounds with the
  reason for its pick. Say which you would overrule (Save Look keeps your choice); the
  dishes too dark on the lamp with their black-ground dye are PLAN 18b-8;
- whether the fade between the two (a MIDI fader on Lamp Ground) is worth playing,
  or only a setting;
- edges on the lamp: the meniscus, the boundary line, lacing and cells were drawn
  for black and are carried over as a darkening or brightening of the light through
  the dye; say if they read wrong (18e makes them from refraction instead);
- Roy, 1963 stays on black (#262): a print with its own paper, and on the lamp every
  pool printed as black ink (100% of the dish);
- a look with the chemistry (Red Cabbage, Chemical Clock, Agate) on the lamp: the
  pH, BZ and Liesegang colours are now filters in the light, so a BZ wave is a pale
  blue band through the orange with the dye still showing.

## 32. The plate's forces as forces (Thin Gap, PLAN 18a-2)

On a thin gap (every look) four of a look's forces now act as the thing they stand
for, and the rest answer the liquid's thickness. Nothing changes with Thin Gap off.

- **Rain Drip** (Settings → Squish Plate, eighteen looks set it): the colour is
  heavier than the clear liquid and falls through it down the plate, in fingers that
  grow by themselves, while the clear liquid rises between them. Before, the whole
  plate slid downhill and drained out of the bottom of the dish. Say if the fall is
  too slow or too fast against how those looks felt; it falls along Tilt Direction.
- **Glass Smear**: the glass slides over the liquid and carries all of it at half its
  speed, colour and clear alike. On an even gap that is a drift, not a shear; where
  a press or a domed plate changes the gap the drift turns. It moves the colour as
  fast as before. Say if a look misses its old smear.
- **Updraft** (nine looks): a draught dragging the liquid's surface, now on all the
  liquid, not only the colour, half as hard where the glass is pressed. It blows the
  same way Rain Drip falls, as it always has; say if it should rise instead.
- **Thickness** (Settings → Squish Plate; on the phone, the Settings tile): turn it
  up from its default and the magnet's pull, the oil's surface tension, Rain Drip
  and Updraft should all slow down as a thicker liquid would, while Turbulence (the
  hand stir) keeps its pace. Turn it down to water and they speed up. At the default
  nothing should look different.
- Vibration does almost nothing on a thin gap (PLAN 18a-2's open item); that is
  known, not this change.

## 36. The intro while the show opens (PLAN 14v)

Open the site in a private window (a cold cache) on the Mac, and once on a phone.

- From the very first moment the mark turns slowly over three pools of blue, teal
  and green, with "Warming the lamp" breathing under the name. When the desk
  arrives the intro should shrink into the plate's preview without a jump in the
  swirl, and never cover the desk's controls.
- **The swirl holds still on purpose** for a few seconds near the start, while the
  plate's drawing shaders compile (PLAN 14v-4: turning through them stopped the
  page's frames on the Mac). Say whether that pause reads as a pause or as a crash,
  and whether the desk still answers a click while it is held. Say also whether it
  freezes earlier, as Chromium starts the GPU (PLAN 14v's open item).
- When the plate is ready the intro should fade into it in about a second, with the
  plate already moving underneath; it should never sit over a plate that is ready.
- A key or a click on the intro skips it to the black plate; a click on the desk
  does not. The projector window and the phone remote never show it.
## 34. Several areas of interest: Velvet Underground, Lumia and Cell Bloom (PLAN 25a)

The owner found Velvet Underground, Lumia and Cell Bloom underwhelming, with one area of
interest. All three are now built on areas of the dish (`src/lib/plateAreas.ts`): a few places apart
on the plate, each with its own liquid and dye, where the look's hands and its music
land. Every other look plays as before.

- **Velvet Underground**, with music: three pools apart on deep violet. Top left, a
  magenta glycerine pool the mids circle; right, a raspberry well where every kick
  lands (its ring, its push and a drop of soap, which carries the colour off the
  surface into a ring); low in the middle, ultramarine syrup that glitters with the
  treble. Say whether the three stay three for a few minutes or run together, and
  whether the dark between them is too much (Dye Budget, now 0.45, sets it).
- **Lumia**, without a beat: three veils of colour in different parts of a nearly
  clear plate, under Wilfred's folded light. The light layer is unchanged; say if it
  now covers the veils too much (the Lumia slider), or if the veils are too faint.
- **Cell Bloom**: three small pools turning slowly under the magnifier on violet,
  packed with paint cells (none were drawn at its zoom before). Say if the cells
  are too big now (Cell Size, 0.6) or the pools drift out of the frame.
- The Go into any of the three and the sequencer stepping onto it should pour into
  the same places.
- **Fillmore East, 1969** (PLAN 25g): its two plates now fill the screen rather than
  sitting as two dishes on black. Say if the two plates over each other read too busy
  without the black between them.

---

## 33. The Finger drags the liquid (PLAN 15b)

The Finger used to move the colour by a hand-written carry, a little taken from behind
it and put a hop ahead, while the push it gave the liquid itself did nothing. Now it is
a solid in the liquid: what it touches moves at your hand's speed, the liquid round it
parts to let it through, and the flow carries the colour, the oil and the ferrofluid
together. It changes how the Finger feels. On Classic:

- draw the Finger slowly across bands or blobs of colour: the colour on its path should
  be pulled along it in chevrons, the way a stylus pulls marbling, and the colour a
  little to either side should bend back the other way as the hand passes;
- draw it fast, then stop: the liquid should stop with the hand within a fraction of a
  second, not coast on;
- draw it through a pool on a ferrofluid look (Magnet Garden, or any with ferrofluid):
  the pool should be drawn out after the hand into a tongue and, once the hand lifts,
  pull itself back into a rounder drop at the tongue's head;
- on Oil & Water: an oil body should go with the hand, its colour inside it;
- on a thick look (Thickness high) the drag should reach less far round the finger
  than on a thin one;
- on the phone, drag a finger across the plate with the Finger tool: the same;
- the remote's pad Finger (the phone driving the laptop): say if it stutters;
- the frame time while dragging over ferrofluid: its carry takes more substeps while a
  fast hand is down.

Say if the Finger now feels too strong, too sticky (a blob that rides along under the
hand), or not enough like a finger in liquid.

## 35. Picking a bottle pours nothing (PLAN 15i)

Picking a liquid, on the desk's shelf, the Design desk or the phone's Dye sheet, puts it
in your hand and nothing on the plate.

- On a look with no ferrofluid (Classic), pick Ferrofluid: nothing lands, and the plate
  stays as it was for as long as you leave it. Pour with the Dropper: only what you
  poured shows, where you poured it.
- Pick Oil, Soap, Milk, then a dye, each without touching the plate: nothing lands.
- With Ferrofluid in your hand, open Magnet Garden: its own ferrofluid is there as
  before. Open Classic from it, then pour one drop of Ferrofluid: only the drop shows,
  not Magnet Garden's ring coming back with it.
- After pouring some, Go to another look with a fade: no ring of ferrofluid lands half
  way through.

---

## 34. A clear film that tears into lace (Clear Film, PLAN 20b)

Settings → Oil & Soap → **Clear Film** (also MIDI, the desks,
the remote and the phone's Dye sheet). 0 in every look. Up, a clear oil film is laid
over the plate, that thick (1 is most of the gap), and it tears open by itself: thin
parts and the dish's specks of dust first, and wherever a drop of Alcohol or Soap
lands. Nothing draws the holes; they are the film dewetting. The film is clear, so
it shows as the lamp's white only with **Lamp Ground** up (§31); on black it is a
darkening of the colour, with the colour full strength in the holes. Try it on Lamp
Ground 1 over a look with dense colour, at Clear Film about 0.4 (tears in a second
or two) and about 0.9 (holds until you drop Alcohol on it). Please say:

- whether it reads as the pale lace of the reference still, and what is most unlike
  it (the holes here grow a raised rim and the film retracts into a thin network;
  the still's holes are cut clean with wide film between them, which is 20c's
  viscous film, not built yet);
- the pace: a thin film tears in a second or two and a thick one holds for twenty
  seconds and more; say if it should be slower or faster (FILM_RATE);
- the size of the holes and of the lace on the wall (they are set by the film's own
  physics on a 384² grid; at 1080p a cell is about three pixels);
- the gestures: Alcohol from the Dropper punches a hole, Oil thickens the film where
  it lands, and moving Clear Film pours more film over everything or draws it off,
  which fills the holes back in (these pours are not in a check: the lab pours
  straight into the film, not through the Dropper);
- a fade into a look with a thick film: on its way up the film passes through the
  thin range that tears over the dust, so it may arrive already torn; say whether
  that reads as a feature or a fault;
- on a look with BZ, whether the reaction's fringe looks as it did (its activator
  is now packed in eight bits to make room for the film);
- the cost on the Mac with the film on (the film is twelve small passes twice a
  frame on a 384² grid; `npm run stages` in the console, or the frame time below).

---

## 33. A click on the laptop is not a beat (PLAN 14x)

On the laptop's own microphone, in a quiet room (no music), with any look:

- Pick tools one after another, press the Speed ride and other rides, and type a
  few keys. The plate should not pulse, squeeze or ring on any of them. Before
  this, a click was heard as a kick and the plate took it as one.
- Clap once, or knock on the table away from the trackpad, with no hand on the
  laptop: the plate should still pulse. That is the microphone hearing the room.
- Then with music playing through speakers and Follow Beat on: ride a fader and
  pick tools through a chorus. The beat should carry on through the clicks.
- On the phone, on its microphone: tap tools and the Amount slider. Same as above.
## 37. More colours, and the hues between them (PLAN 18l)

Every look except Velvet Underground, Lumia, Cell Bloom, the Fillmores, Sensual
Laboratory, Clock Glass, the ferrofluid looks, Roy and the three chemistry and liquid
looks now carries five or six dyes of one family (Classic: yellow, amber, hot pink,
magenta, ultramarine, blue), and five are on the plate at once. Each dye now changes
with depth: a thin wash is a pale tint of it, a deep pool saturates, and a deep yellow
goes amber, a deep pink crimson. Where two colours meet, the mixture should walk
through the hues between them rather than switching.

- Play Classic, Galaxy, Acid Trip, Solar Flare and Oil Wheel for a minute each. Count
  the colours on the plate at once; it was two in most looks.
- Look inside a pool, rim to core: a ramp of one colour, not a flat disc.
- Where two neighbouring colours meet: a band of in-between hues, not a seam.
- If a look now reads muddy (opposite colours meeting go dark), or too pale at its thin
  edges, say which; each look's dyes are a line in `src/presetPlate.ts`.
- On the phone: the same looks show the same colours.

---

## 37. The Magnet is a real magnet (PLAN 9v)

The magnet under the glass was a point; it is a cylinder magnet now, a rod 20 mm
across and 40 mm long at the tool's own size on the 20 cm dish, and Magnet Size
makes it a wider rod held at the same gap (10 mm to 40 mm across), not the same
magnet scaled away. On Classic, desk and phone:

- at the tool's own Size the spikes should stand as far out and as tall as before
  (`npm run disc`: out to 0.157 of the plate against 0.156);
- Size all the way up: the hedgehog should be wider and the spikes taller than
  before at the same Size (on its axis 2.2 times the tool's own field, where the
  deepened point stayed at 0.95), and a pool dragged with it should stay with it
  from further out;
- Size all the way down: a few spikes under the fingertip, now weaker than the
  tool's own size (a quarter of its field), where before they were as strong;
- Ferro Maze and Ferro Paint: their own magnets were turned up (0.3 to 0.45, 0.5
  to 0.6) because a magnet's strength is now its field, whose pull far off goes as
  its square. Say whether each still gathers its ferrofluid as it did. A look you
  saved with a low Magnet Strength was not turned up: at 0.3 its far pull is now
  about a third of what it was. Say if Strength should read the old way (it would
  need a saved-look version, PLAN 9v-height);
- the frame time with the Magnet held (below): the field is now worked out from
  elliptic integrals wherever the magnet reaches, on the plate and in the solver.

## 38. Roy, 1963 opens as a panel (PLAN 21e)

Pick Roy, 1963. It should open as a Lichtenstein panel: flat red, yellow and blue
shapes and brushstrokes apart on white, outlined in black, with fields of Ben-Day
dots, and no black stain. The opening is measured (`npm run royopen`); a minute of
the show is not:

- watch it for a minute with music: do the pours and drops keep it a print, or do
  the inks run together into dark patches again? Its Dye Budget is now 0.45 (was
  0.9): say if it reads too empty, or still muddies;
- are the dot fields big enough, and is there enough colour? Say which way.
- add a green, then a purple, with the bottles: they should print as a bright
  comic green and a violet, flat and outlined, not as yellow or blue (QA-16).

## 39. Clock Glass and Ferro Paint after their references (PLAN 4a-clock)

- **Clock Glass** now lays a purple water with a dozen bodies of red, amber and cobalt
  oil scattered over the dish, each with a dark rim, the way a clock-glass dish at the
  Fillmore looked. Bodies that touch merge and mix their colours, as dyed oils do. Say
  whether there are enough of them, whether they are too big, and whether the purple
  should be another water colour. The automation's drops still land any of the dyes
  anywhere, so over a minute or two watch whether the water keeps one colour or drifts.
- **Ferro Paint** opens with amber, teal and coral in their own patches instead of
  one green. They still blur together over a minute as new drops land.
- **Oil & Water**, and any plate where oil is poured with colour already on it: the
  oil now keeps the colour that was in it when its bodies are first tracked, instead
  of letting it run out into the water. If oil you pour onto a coloured plate looks
  more tinted than before, that is why.
- Ferro Maze, Magnet Garden and Ferro Paint's maze are unchanged: still coarser than
  the references, with a brown haze. That is PLAN 9aa, its own change.

## 40. The dye's edges, on the laptop (PLAN 1a–1d)

The looks were reported as "very pixelated ... very digital" on the laptop's web app. The
largest cause was the pigment's grain thresholding every dye edge into a fringe of single
lit and dark flecks; the grain now sits inside the colour and the edges are smooth lines.
On the laptop, in the browser, full screen:

- Classic, Velvet Underground, Jellyfish Bloom, Oil & Water and Colorful Cosmos: look
  closely at where one colour meets another or the dark. The edge should be a soft line
  the way a liquid's is, with no crawling dots along it, and the colour inside should
  still have a fine pigment texture (the Granulation control turns it up and down);
- say whether any look still reads as "digital", and where: a regular grid of dots
  (Agate's rings are one, PLAN 1b), blocky steps along an edge, or the picture soft and
  upscaled overall (PLAN 1c);
- with `?debug`, run `chromaglassDebug().engine` in the console after half a minute on
  each: it says which grid the laptop settled on (`WebGPU · 512² · 1.5x` is the top).
  On CI's Mac every look settled on 256² (PLAN 1d); if yours does too, say which looks.

## 41. The magnet's thin fingers (PLAN 9ab)

A finger the magnet pulls out thinner than the plate's grid used to be drawn as nothing,
because the plate draws only past the ferrofluid's half-full line. Now it's drawn as thin
ferrofluid: brown where it's thin, near black at two-fifths full. On Magnet Garden and
Ferro Maze, desk and phone, hold the Magnet close to a pool's edge:
- the fingers should run out to their thin tips and fade to brown there, not stop short
  with bare dye beyond them (`npm run fingers`: 13 fingers 0.12 out, where 2 used to be drawn);
- the edge of a thick domain should stay a razor line with no brown smudge round it;
- say whether Ferro Maze's haze between its domains (PLAN 9aa) reads browner than before.
  The haze is the same ferrofluid under half full, so it is drawn by the same rule.

## 42. Each poured liquid as thick as it is (PLAN 18d-1)

Glycerine, syrup, milk and alcohol now carry their real viscosity into the flow. Glycerine is
fifty times the default clear liquid, syrup five, and milk and alcohol are thinner than it.
Before, all four were one "body" number that dragged a little. Pick Glycerine, then Syrup,
and drop them with the Dropper (desk and phone) on Glycerine Drift, Deep Ocean, Aurora Borealis, Velvet Underground and Lumia:
- a drop of glycerine should sit and crawl while the plate's flow goes round it, not ride
  along with it (`npm run thick`: a pool of it falls at 0.049 of a pool of colour);
- syrup should do the same, less strongly;
- on a thick look, a drop of syrup should run ahead into the liquid round it;
- milk (Galaxy, Jellyfish Bloom, Poster 1969, Milk Marble, Roy) is now as thin as milk really is.
  Its edge still holds, through its own "repel". Say if those looks lost a slowness you liked.

## 43. A pour is liquid, and glycerine stays until it is flushed (PLAN 18c-1, 18d-2)

Every bottle you pour now adds liquid to the plate: on a thin gap (every look) it pushes
what is already there out of its way, and what reaches the rim leaves the dish. A held
bottle lets go as a squeezed dropper does, half a millilitre a second. And a poured liquid no longer fades: glycerine
stays thick until clear liquid poured after it has pushed it out. On the desk and the phone:
- hold the Dropper of Water in the middle of a colourful plate (Deep Ocean, Aurora Borealis):
  the colour round it should be pushed outward into rings, slowly, as water dropped into a
  real dish pushes it (`npm run flush`: a ring moves out by 1.006 of the volume poured);
- drop Glycerine on Glycerine Drift, wait a minute: the pool should still be thick (before,
  it had thinned to a third in 22 s). Then hold Water in its middle: the glycerine should be
  pushed out into a ring and the middle run free again;
- leave Glycerine Drift, Deep Ocean, Aurora Borealis, Velvet Underground and Lumia running
  ten minutes each: say if any goes stiff and stays stiff (the automation stops pouring
  glycerine at 0.3 of the dish, and only its water and soap pours flush it, PLAN 18d-2a);
- say whether the push from a held bottle is too weak, too strong, or right (PLAN 18c-5).

## 44. Each liquid in its own colour, and a dye in it (PLAN 18d-12)

Each bottle now pours what the liquid itself looks like until you pick a dye for it: Syrup
amber, Oil a pale gold, Ferrofluid black, Milk white, and Glycerine, Alcohol, Silicone,
Soap, Acid and Base clear. Water still comes with a blue dye in it. A dye picked for a
bottle goes into the liquid rather than replacing it, and **Natural**, at the head of the
dye swatches (the shelf, the Design desk, the phone's Dye sheet, the remote), takes it back
out. On the desk and the phone:
- pick Glycerine and pour into a colourful plate (Deep Ocean): no colour should land, only
  the clear hole it opens; on a look with Lamp Ground up the hole should be lamp-white;
- pick Cherry Red with Glycerine: it should pour red. Pick Natural: clear again;
- pour Syrup on a dark look: amber, darkening where it pools deep. Pick a blue for it: a
  dark green-blue, the amber still in it;
- pour Milk: a white body on a black-ground look. On a Lamp Ground look it reads as clear,
  where real milk would throw a grey shadow (PLAN 18d-12c, 18j);
- say if any liquid's own colour looks wrong to you, or if Oil's pale gold is too faint to
  be worth it.

## 45. Beat Squeeze, Plate Rock and Turbulence do something (PLAN 27a–c)

With music playing (a song with a clear kick), on Classic and on Fillmore East, on the
Perform desk and on the phone:
- **Beat Squeeze** from 0 to the top: each kick should press the whole picture outward from
  near the middle and let it come back, a breath on the beat. At the default 0.5 it should
  be plain without being a lurch; say if full is too much;
- **Plate Rock** from 0 to the top: the colours should slosh one way on a kick and swing
  back, the thicker colour sliding through the thinner. At 0 nothing sloshes. Say if full
  pours the colour off the dish. The picture as a whole should not move: since 27a-7 the
  cover glass sloshes the whole picture only with **Frame Sway** up (0 by default), so an
  evenly coloured look barely moves with Plate Rock alone;
- **Turbulence** from 0 to the top: at a look's own value it should look as it did; past
  the middle it should start churning, and at the top stir the plate into streaks within
  a second or two. Say where on the slider it stops being pleasant.

---

## Reading the frame time while you do it

`?debug` puts `chromaglassDebug()` on the window. `status.frameMs` is the real
frame interval, `status.label` is the solver and grid actually running, and
`status.steppedDown` says whether the governor has had to retreat. `?set=` takes
any setting by name, semicolon separated, and lasts for that page load only —
nothing it does reaches a saved look.

## 44. Blow as air on the film (PLAN 15g)

The moving Blow no longer carries the colour by hand: its breath drags the liquid's
surface, and the flow it makes moves the colour, the oil and the ferrofluid. On Classic,
then a thick look (Thickness up), then a ferro look, draw a Blow slowly across a pool:

- Does the colour stream along the way you blow, with the liquid either side curling
  back (the flow round a jet), rather than a blob hopping ahead of the cursor?
- Is it about as strong as before? If it feels weak or too strong, say which way: the
  breath's speed (8 m/s at the surface, PLAN 15g-6) is a guess to set by eye.
- In a thick look it should move much less. Does that read as the liquid being thick,
  or as the tool not working?
- A Blow held still (not the straw) still does what it did; that is 15g-2.
- Since 15g-11 the breath is a jet: drag a short way and hold. Does the liquid keep
  streaming the way you dragged, a tongue running on a palm ahead of the pointer, for
  as long as you hold? Does a slanted stroke blow along the slant, without wavering?
  If the plume reads too long, too short or too wide, say which: its core and spread
  are textbook numbers for a jet, not a measurement of a breath over this dish.
- Since 15g-12 wind lays no bubbles and a press that never moves is the straw: one
  round bubble that grows while you hold. Is anything left of the flower-like ring
  round floating bubbles after a Blow (PLAN 15g-15)? If you miss the wind's bubbles,
  say so: they were a stand-in, and what would be real is foam at a dish's edge.


## 46. Turing Print (PLAN 26d)

Pick **Turing Print** on the Perform desk, then on the phone. With music, give it half a
minute: labyrinths should grow out from where the reagent drops land, blue-black on the
white lamp, every stripe about the same width. Then stir it with a hand or a Blow:

- Do the stripes read as a print, black and white, or as soft grey worms? The edge is the
  chemistry's own, about a fifth of a stripe; say if you want it harder (PLAN 26d-2);
- After a stir, do the stripes drag into whorls and heal back to their own width within
  a few seconds?
- Are the stripes the size you want? Pattern Width on the Design desk or the phone's
  Looks sheet moves it; say where you would set it;
- On Sensual Laboratory and Neon Coral Reef the coral is now half the size it was, and
  grows where it grew. Better, or did the bigger coral suit those looks?
- Pour a bottle of colour into Turing Print (PLAN 26d-3): does it show through the
  stripes, or do they hide it? Where the colour and the dark print meet, is the
  multiplied look right, or should the print win (26d-3b)?
- Print Ink (the lamp pins, the phone's Settings rail): drag it from Starch round the wheel.
  Is each hue a solid colour on the white lamp, with the same stripe edge as the indigo?
  Does a Go between two looks with different inks switch cleanly?
- Let Turing Print run with music and Evolve for a minute: pours now pile up under the
  stripes (the dye budget counts the pours, not the print). Is the paper darkening under the
  print too much by then, so the budget on this look should be lower than 0.35?
- Drain the plate while Turing Print is on: the print should drop away as the dye drains
  (it no longer holds still), then the plate empties and the print grows back.

## 47. The test pattern and Identify on a real wall (PLAN 8e)

With the projector up, open Load-in and switch **Test pattern** on in the Wall panel:

- Is the grid square and the circle round once the corners are dragged right? The grid is
  kept square by the shape of the projected quad, so a keystone shows as cells that are not;
- Are the lines bright and thin enough to drag a corner against from where the audience
  will stand, and are the corner numbers (1 to 4, clockwise from the top left, as the
  corner handles are) readable from there?
- With shapes in Mapping, does each carry its own number in its middle, and does
  **Identify** flash every number clearly enough to find the shape called 3?
- With **Rear** on, the pattern is mirrored with the show (it is drawn as the picture is).
  Is that the way round you want it, standing behind the screen?

And the header at 1024 (PLAN 8h): with the window that narrow the dots fold into one
**Status** button. Is one dot (green while anything is connected, red while recording)
enough, or should the button carry a dot per input (PLAN 8h-1)?

## 48. A panel on a second display (PLAN 8g)

With a monitor beside the laptop, open a panel's own window from its header (the button
left of float, or right-click the title, **Open in its own window**) and drag the window
to the monitor:

- Does the panel look as it does on the desk (fonts, colours, knobs), and do its controls
  move the plate on the laptop at once?
- With the focus in that window, the show's keys (Go, Blackout, R) do nothing yet (PLAN
  8g-1). Is that a problem at a gig, or is the window only touched with the mouse?
- After a reload the panels are back on the desk (a browser will not reopen windows by
  itself). Is one click to put them back worth adding (PLAN 8g-2)?

## 49. Preview builds on a copy (PLAN 8b)

With the projector window up (or a cast), put the plate bar on **Preview** and change the
look: pick another, ride a few sliders, clear the plate. The wall should carry on with
the look it had, while the desk's preview shows the copy. Then click **Wall** in the
header (or ⌘⏎; the plate bar's Send to wall button went in PLAN 35c-4): the wall should
fade to the copy's look over the Go's fade.

- Does the wall stay exactly as it was while you build? The dimmer, the mixer and the
  music still move it on purpose; nothing else should.
- Does Send to wall look like a Go, the colours handed over rather than cut?
- Switch to **Live** with unsent changes: the desk goes back to the wall's look and the
  changes are dropped. Is that what you want, or should Live send them (PLAN 8b)?
- The copy is a second engine. Does the laptop keep its frame rate in Preview with a wall
  up, and does the wall's?
- The wall's look stands still under the drift until it is sent (PLAN 8b-2). Noticeable?

## 50. Draw shows the wall, and lands under the finger (PLAN 8-draw-a)

With the show server running (`npm run show`) and the projector up, open the remote on a
phone and an iPad (Draw is the screen it opens on).

1. The frame shows the wall, moving, within a blink of the projector: drop with one
   finger and the colour appears under it on the pad as it does on the wall.
2. Drop near each corner of the frame and on the edges: the colour lands under the
   finger on the wall too, with the dish turning (Classic) and with the closeup in.
3. Lock the phone for ten seconds and unlock it: the picture comes back on its own.
4. Say if the lag reads as a delay under the finger; if it does, the size or the rate
   (`lib/padPicture.ts`) is the trade to revisit.

## 51. Evolve changes slowly with the song (PLAN §10 step 8)

On the Mac, a look you know (Classic, then a ferrofluid look), Evolve on at its default
speed, ten minutes with a song that has builds and drops, then five with nothing playing.

1. The look should change by itself in slow moves you can follow: the oil thickening,
   the glass going glossier, the chemistry coming up. One thing at a time, never a jump,
   and never anything that sways, spins or presses the whole picture.
2. After a drop it should lean busier over the next half minute; through a breakdown it
   should settle. The colours of new drops change at a drop or a breakdown.
3. With nothing playing it should still wander, more slowly.
4. Say if a minute's glide reads as nothing happening (the moves are too small) or as
   the look drifting away from itself (too big).

## 52. Bass Drop moves the frame, nothing else does, and three looks answer the hits (PLAN 28f)

On the Mac, a song with a band's drums (the showreel's, or anything with a kick and a snare).

1. Bass Drop is the one look whose picture moves with the music: the plate rocks on each
   kick, a hard kick harder, the frame sliding a little with it (Frame Sway 0.35). Say if
   it is too much, or not enough to be worth having on one look.
2. Cyberpunk: each kick churns the neon, the snare curls it tight, the hats raise fine
   beads, and between the hits it settles. Fillmore East: more colour while the bass is
   in, a small stir on each hit. Lava Lamp: the plumes a little livelier under the bass,
   the colours turning sooner on a held chord, nothing jumping on a hit.
3. Oil Wheel turns at its motor's speed whatever the band does. Any look not named: the
   frame holds still with the music.
4. Say whether each of the three answers the music the way an operator's hand would, or
   twitches. They are the pattern the other looks will follow.

## 53. The closeup holds still through the song (PLAN 27a-8, QA-31)

On the Mac, Macro Bead or Ferro Paint pushed in to 6x, a song with a hard kick, Frame Sway
at 0 (the default).

1. In Hold, Follow and Auto the frame should not punch, pump or shiver with the music: the
   drop drifts, the dye moves round it, and nothing else moves. Turn Frame Sway up to 1
   and the punch-in on the kick, the push and the treble tremor come back; at 0 they are
   gone to the pixel.
2. In Auto a cut should land on the drop's middle and stay, not slide the last stretch to
   it. In Follow a drop drifting fast should sit near the middle of the frame, not trail
   behind it.
3. With nothing playing, a drop on still paint should sit dead still at 6x: no shimmer at
   its edge from frame to frame.
4. Say whether Auto's slow breathing zoom, which is not from the sound, is a signature
   worth keeping or one more move the rig should not make (27a-8-1).

## 54. Ferrofluid halos are blacker and ripening slower in every look (PLAN 29c)

The thin gap's Cahn–Hilliard step (`phaseCHVolume`) now uses a degenerate mobility,
`4m(1 − m)` at each face's mean share, and `phaseCompress` returns what the flux limiter
withheld at a moving edge. Because every look opens on Thin Gap, ferrofluid halos are
blacker (less brown leak into the oil round a drop or domain, `npm run ferrorest`: cells
over 0.01 grow +94 at rest against +248 before, and the drop holds 90 of 100 half-full
cells against 84) and Ostwald ripening across the oil is slower in every look with
ferrofluid:
- On Magnet Garden, Ferro Maze and Ferro Paint, watch a poured drop and the domains' edges
  over a minute: the rims should stay blacker with a narrower brown halo, and small drops
  sitting apart from a pool should hold their size longer instead of bleeding into the oil.
- A drop dragged fast by hand still sheds its trailing rim into the oil's return flow
  (PLAN 29c-8).
- The magnet's pull on a drop is felt at its rim first. The force a cell gets is the
  Kelvin gradient times the cell's ferrofluid share times (ν_clear/ν_ff)^(1−φ): a cell
  of ferrofluid alone moves about four and a half times faster than the same push on the
  oil, and a drop in the oil goes at about 0.8 of the reference speed, so the rim runs
  ahead of the oil and a drop should lean into the pull and then follow the magnet as a
  whole, not tear. `phaseMomentum` carries the ferrofluid share along itself, so a
  dragged drop should keep its edge rather than smearing behind it. Drag a drop slowly
  at a deep magnet and then fast at a strong one: slowly it should hold together at
  Darcy's speed; fast it may leave a thin trailing film (29c-8), but its front should
  stay sharp.

## 55. The Turing Print keeps changing (PLAN 26d-6)

Turing Print now has a Drift control (`turingDrift`; the look sets 0.7), which slides the
reaction's feed and kill across the plate on a 40 to 90 second clock so the maze keeps
rearranging after the chemicals meet. In the lab a settled maze correlated 0.90 with itself
fifty seconds later without it, 0.64 with it at 0.7 and 0.59 at 1.0 (0.67 and 0.50 before the
stripes-to-spots glide of PLAN 26d-6a). The Mac's numbers for
the same line are unmeasured: read them off the first run of the `fifth` shard. On a real GPU:
- Open Turing Print, pour reagent, and watch for two minutes without touching the plate. The
  stripes should keep sliding, branching and joining in different parts of the plate at
  different times, slowly enough that no single frame looks like motion, and with no music
  playing or with music: the music must not change the pace.
- The grey patch should be gone, at 0.7 and at 1.0: the lab's flattest tile (searched every
  16 pixels) keeps 0.93 and 0.77 of the stripes' contrast. If a soft grey area still shows on the Mac, that is Metal's
  rounding and the cap line needs refitting there (PLAN 26d-6a).
- Watch for stripes breaking into dots in some regions and dots running back into stripes
  in others, over a minute or two. It should read as the chemistry changing, not the plate
  emptying and refilling; if a region goes nearly bare for a moment between the two, the
  glide is too fast. Is Drift 0.7 the right pace, or too busy?
- Drift at 0 should be the print as it was: settled, then only creeping.
- The control is on the Perform desk's lamp pins, the phone's Settings rail and the remote,
  and it takes a MIDI knob.

## 56. A bubble's middle is the plate, not a tinted disc (PLAN 33e)

Bubbles were drawn with a dim dye-coloured disc inside a dark band, the donut. The middle
is now the plate itself with at most a tenth of the film's tint. The lab's numbers are in
`docs/plan-shipped.md` §33e; the Mac's are unmeasured (`bubblelook` runs in the open
shard on software WebGPU). On a real GPU:
- Pour a dye, blow bubbles with Bubbles at the default, and look at a small and a large
  bubble on a dark look and on a lamp-ground look. A large one should be a clear window
  edged in a thin dark line; a small one a dark dot with a pin-point; neither a coloured
  disc inside a ring.
- A bubble in clear water should not be a grey disc. It is drawn at 70 % strength there
  (PLAN 33e, third bullet); say whether that reads as a flaw.
- Zoom in past the middle of the zoom's fade: the closeup's bubble is lit and domed, as
  before, and the change between the two views is as smooth as it was.

## 57. No soft glow round a bubble's hole (PLAN 33b)

The dye beside the hole a bubble cuts was lit like a ridge, a pale soft ring two to four
cells wide. The dye's normal is now flat beside the air. The lab's numbers are in
`docs/plan-shipped.md` §33b; the Mac's are unmeasured (`holeline` runs on software WebGPU).
On a real GPU:
- Pour a dye with Edge Relief at the default, blow bubbles and look at the dye round a
  small and a large one on a dark look and on a lamp-ground look. There should be no pale
  ring outside the bubble's own dark edge.
- Look at the pool's own edge into clear liquid: it should keep its relief as before.
- Where two dyes meet beside a bubble the relief may be weaker within a few cells of the
  bubble (PLAN 33b-2); say whether that shows.


## 58. Tilting sloshes the liquid (PLAN 18a-13)

The new **Slosh** dial (0 by default) makes a tilt send the liquid across the plate, pile
on the low side and come back when the tilt is reversed. The CPU half's numbers are in
`docs/plan-shipped.md` §18a-13 (`npm run slosh`); the GPU half is unmeasured here. On a
real GPU:
- Pour two or three dyes, raise Slosh to about half, then tip with Tilt Direction (or
  the phone's Tilt) one way and, a second later, the other. The colour should slop across
  and back and mix. Say whether the pace is right: the top of the dial is the fastest the
  scheme is stable at (`SLOSH_LEAN`), and the owner may want it faster.
- At the default Thickness the liquid does not ring, it flows to the new level (about 1%
  overshoot). Lower Thickness to about 0.3 and tip again: it should now run past the
  level and return. Say whether the default should be thinner for this.
- With Slosh at 0, and with no tilt, the plate should look exactly as before.
- Shake or music: nothing should slosh from sound, Plate Rock or Frame Sway. (Gravity itself
  can be moved by a look, Evolve or a patch on it, and the slosh follows that tilt; say if
  that should be held out.)
- On the phone, a held tilt fades out of the remote 2.5 s after the last reading, so the
  liquid runs back to level on its own while the phone is held still: the same fade Plate
  Rock has, now visible as a slop. Say whether it reads wrong.

## 59. The closeup is the liquid, not cells (PLAN 33g)

Paint Cells and Macro Lacing now default to 0, and the closeup's relief is lit by a lower
lamp. The lab's numbers are in `docs/plan-shipped.md` §33g; the Mac's are unmeasured
(`macroview` runs on software WebGPU). On a real GPU:
- Pour a dye, stir it, and zoom in to 4x and 6x (the pinch, the Auto camera) on `classic`,
  `jellyfish-bloom` and a dark look. It should read as the same liquid seen nearer: a
  glossy, domed surface with a raking highlight, no ring-packed cells and no dark
  filaments.
- Say whether it is 3d enough. If not, the next steps are PLAN 33g-2 (refraction, depth of
  field, parallax); the lamp's lowering and the dome gain (×14) are the two numbers to move.
- Say whether the highlight burns out on a bright pool, and whether a pool's edge reads
  as relief without a drawn outline.
- `macro-bead`, `cell-bloom` and `lace-run` draw no cells now either (the owner, 2026-10-29,
  PLAN 33g-3); Lacing Run alone keeps its dendritic lacing. Open Macro Bead, Cell Bloom
  and Lacing Run at their own zoom: Cell Bloom should read as three turning pools of
  silicone and oil, Macro Bead as domed wet beads, Lacing Run as lacing without cells.
  Say whether Cell Bloom's name should change now that it has none.

  *(33g-2a, 2026-10-30.)* In the closeup the oil beads are laid twice the size scale, and
  Macro Bead's Beads dial is 0.7 (was 0.35). Open Macro Bead and Lens Pools (Cell Bloom,
  renamed) and look at 3x to 5x: the beads should read as glass lenses with the plate upside
  down in them and a dark ring, big enough to be the picture. Say whether they are too big
  or too many (the factor is `MACRO_BEAD_SCALE` in `lib/beads.ts`, the dial the look's
  Beads), and whether the lens beads over the dye's dark ground look like glass or like
  holes. Beads already on a plate keep their size until they retire, so switch looks, not
  only zoom, to see the full effect.

## 60. The kick's dye burst is clumps, and has a dial (PLAN 27f-1)

Play a look with a clear kick (Classic, Poster 1969) at Audio Impact 0.6. Each kick should
throw a burst of dye droplets that breaks into two or three uneven clumps at different angles
and distances, some small and some large, not an even wreath round one circle. Kick Bloom
(Show section; remote; MIDI) at 0 should stop it entirely and Beat Squeeze 0 and Plate Rock
unchanged should leave only the tilt; at 1 it should be as much dye as before, at 1.5 more.
Check that the burst reads as the kick, not as the plate being pressed.

## 61. Plate Rock rocks with the bar, Beat Squeeze presses where the kick lands (PLAN 27f-2, 27f-3)

Play Classic with a band at 120 bpm or so, Plate Rock at its 0.45 and Beat Squeeze at 0.5,
Kick Bloom at 0, then at 1. Plate Rock should be the slow move: the heavier colour sliding one
way across a half bar and back across the next, the direction turning a little each time, and
nothing jolting on the kick itself. Beat Squeeze should be the quick one: each kick a dent
where it lands, a fifth of the dish across on the default oil, the colour pushed out of it and
running back in a third of a second later (fingering back in where Fingering is up). Turn
Thickness up: the dent should tighten to a fingertip; down toward water, it should widen.
Bass Drop should still press the whole glass. Say whether the rock's pace (one lean every two
beats) is right or wants one a bar, and whether the dent wants to be bigger.

## 62. The landing page (PLAN 34a)

Open the site in a private window, at a laptop's width and on a phone. The page should say what
ChromaGlass is in the first screen, and "Play free" should be the one obvious thing to press; the
sign-in then opens over the page. Say whether: the headline and the line under it are the words you
would use (they are drafts); the hero's cross-fade of five frames is slow enough not to be noticed
and not so soft on a big screen that it looks like a blur (it is 480 px frames, PLAN 34a-3); "From
the maker" is something you would sign, and the 14-day refund line matches what you will honour;
the Free, Home and Pro cards promise only what the app does today. Then sign in, sign out and come
back: the page should not flash for a returning visit.


## 63. Bass Boost presses harder (PLAN 27g)

Play a track with a clear kick and bass line (the Sound panel's Bass Boost, in Audio Input; on the
phone, the same slider in Settings). At 1 nothing has changed. Turn it to 2, then 3: each kick and
bass note should dent the glass visibly deeper, the colour pushed out from under it harder and
running back as the bass falls, and each kick's dye should throw further. It should read as more
bass, not as a busier or shakier plate, and nothing should move the whole frame. Say whether 3
is too much (the press at 3 is three times the default's depth), and whether 2 feels like the
bass you wanted.

## 64. Oil sloshes on water, and bores (PLAN 18a-13a, 13d)

The slosh dish is two layers now, oil lenses riding on water, solved on the GPU with a
Riemann flux, so a hard tip makes a running jump (a bore) instead of a smooth slope. The
numbers are in `docs/plan-shipped.md` §18a-13a (`npm run slosh`, `sloshgpu`); the Metal run
is the plate shard. On a real GPU:
- On a look with oil on the plate, raise Slosh to about half and tip one way,
  then the other. The water should run ahead and the oil lag behind it and shear past it:
  two speeds, not one sheet. Say whether the oil reads as floating.
- Lower Thickness to about 0.2 and tip hard and fast: the first wave should steepen into a
  sharp front that runs to the rim and back. Say whether it reads as a wave or as a jolt.
- Bass Drop with music: its Beat Squeeze should now send a ring out from each kick that runs
  to the rim and back, and its Plate Rock should slosh the whole dish, a little (Frame Sway
  0.35). Off Bass Drop, Beat Squeeze's ring starts from the sheet's one dent where the kick
  lands (27f-3), narrower. Say whether the whole-dish slosh is too much (the frame-motion rule).
- Any other look (Frame Sway 0) with Plate Rock up: the rock should tip the dye as it did,
  and not slosh the whole dish.
- With Slosh at 0, Plate Rock at 0 and Beat Squeeze at 0, the plate should look exactly as
  before.

## 65. A new song brings a new look, on its beat (PLAN 14z)

Settings, Audio Input, On a New Song: pick New preset (it opens on Keep until you have judged
this; on the phone, the same control in Settings). Then play your own music the ways you play it
at a show, through the microphone in the room as well as through the laptop:

- An album or playlist with gaps: the new look should come in about a second into each new
  song, on one of its first beats, fading in over a second. Nothing should change during a quiet
  bridge, a stop before a last chord, or a long fade-out.
- A crossfade (a DJ set, or a player's crossfade setting): the change waits for the show to
  recognise the song, usually 7 to 8 s into it for a song it has heard before, and then blends in
  slowly under the music (about four seconds). A song it has never heard waits for the song
  recognition service, up to about 35 s.

Say whether a change ever lands in the middle of a song, whether one is ever missed, and whether
the speeds feel right; if they do, On a New Song can open on New preset again (14z-4).

## 66. The cartoons, poured and filmed (PLAN 14ac) — withdrawn 2026-11-13: the shelf is gone (14ag)

On the desk, the Dye panel has a Cartoons shelf under Image… and Video…; on the phone, it is at
the bottom of the dye sheet. Each cartoon has Pour and Film.

- **Pour** The Skeleton Dance on a dark look (Classic) and then on a pale one. It pours the
  picture's light as dye, so a cartoon with a light background lays a lot of white; say whether
  that reads as the cartoon or as a wash, and whether pouring the *drawing* (the dark ink) would
  be better (14ac-2).
- **Film** Swing You Sinners! with Film Mix at its default and at full: does the cartoon read
  through the dye, and does the grey picture want the look's colours (14ac-4)?
- Leave one pouring for a whole loop (five to seven minutes) and say whether it ever stutters
  or the plate slows; the pour's stutter every frame is fixed (14ab-1), but its per-pixel work
  on the CPU is still open (14ab-2).
- Say which of the four earn a place, and whether you want more (Ruttmann's abstract
  Lichtspiel films are the next candidates, 14ac-3).

## 67. Areas that listen for themselves (PLAN 25h)

Three looks now play their music in parts of the plate rather than over all of it. With a
record on, through the room microphone and through the laptop:

- **Velvet Underground.** Each kick should warm and fold the raspberry soap well on the right
  (the paddle turns the other way on each kick), the mids should fold the magenta glycerine
  top left slowly, and the hats should drop ultramarine and purple into the syrup low in the
  middle. The violet between should stay dark. Say whether each pool reads as following its
  own instrument, and whether the soap well's fold is too busy or too slight.
- **Jellyfish Bloom.** Its four bells now sit in fixed places, a band each: the lowest, middle
  bell should pulse pink and teal on the kick, the top bell's fringe should ruffle on the hats
  (and go icy blue when the top end is bright), the two side bells should fill on the mids.
  Before, the bells were scattered at random and the music landed in the middle.
- **Bass Drop.** Kicks should take three wells in turn (crimson, blues, magenta) instead of
  all landing in the middle, and the wells should stay apart (its Center Gravity went 0.4 to
  0.15 so they do not slide together). Say whether it lost the weight it had.

Settings, Patches, on any of the three: each patch has a thumbnail of the plate with the
look's areas; tap one to aim the patch there, and Fire on a hit gives it a gate. On the phone,
the same sheet. Say whether the picker is clear and big enough under a thumb.

## 68. Beat Squeeze's sheet gives back at the liquid's own pace (PLAN 27f-4)

Classic with a band at 120 bpm, Beat Squeeze at 0.5, Kick Bloom at 0, Frame Sway 0. Each kick
should still be a dent where it lands, but now its letting go is the liquid's: on the default oil
most of it springs back at once and the last of it settles over a fifth of a second, with a faint
ring of colour pushed out round the dent and drawn back. Turn Thickness to full: the dent should
tighten and hold, coming back slowly over a second or two, the ring round it plainer. Toward water
it should be wide and gone almost as it lands. Little outside the dent and its ring should move on
the kick (under half of what the old dent moved there). Say whether the thick liquid's slow give-back reads as syrup or as lag, and whether
the default oil's dent still reads as a press. A real sheet on a thin liquid would not just give back: on the
default oil and toward water it would swing past rest once or twice (a slow wave under the sheet,
about a quarter of a second a swing) before it settled, which the solve leaves out (PLAN 27f-8(f)).
Say whether the give-back looks too dead next to that, which would make the inertial sheet worth
building.

## 71. One Record button (PLAN 14ae)

On the desk, press the Record button in the header (or R): a plate video starts, the button
turns red with one clock, and a single Rec dot appears. Press it again: it stops and the file
is in the Record panel (the sliders button) under Plate video. In the panel, turn on Take as
well and press Record again: both run from the one press, and the dot says "Plate video + Take".
Paint a little, stop, and the take is under Takes with Replay. Say whether "Record · Plate
video" on a wide desk reads at a glance, whether "Plate video" and "Take" are the words you
want, and whether the Song film row belongs in the Record panel. On the phone: More, then Record
makes, pick Take and press Record.

## 69. Any camera, and which camera does what (PLAN 14ad)

With a second camera plugged in (a USB webcam, a capture card or OBS's Virtual Camera):

- **Settings, Film.** Pick the second camera under Webcam, then press Webcam: its picture
  should be on the plate, and the Source line should name it. Pick the laptop's camera while
  it shows: it should switch without pressing anything else.
- **Pull the cable** while it shows: the film should go off with a line saying it was
  unplugged. Plug it back in: it should come back by itself. Say how long that takes on a
  real camera (the code waits for the browser to list it, not a timer).
- **Settings, Motion camera.** Does the first line make it obvious that this one stirs and
  is never shown, and that Webcam is the one that shows a picture? Pick a camera for it and
  switch it on; the film's camera should stay what it was.
- On the phone, both pickers are on the Settings sheet's Film and Motion camera tabs.

## 70. On reads on (PLAN 35a)

On the laptop in a dark room, and on the phone, with no reading of labels:

- **Film.** Load a demo loop with Film: its Film button and Video file in Source should be lit
  violet, the row should say "playing as film", and Off should not be. Pour another: its Pour
  lights too. Say whether you can tell which loop is doing what from across the room.
- **The desk.** The layout switch, the tools, the layers, the bottles and the palette list: the
  chosen one is a solid violet now, not a lighter grey. Blackout is grey until pressed, then
  solid red. Say whether the violet is too loud anywhere, or
  whether anything that is on still looks off.
- **The phone and the remote.** The dock's open sheet, the tools, Looks and the Motion sheet's
  tiles. Pause is lit while the plate is paused. The remote's Blackout is grey until it is on.

## 75. The Mac app downloads, and finds its own updates (PLAN 13-update)

On the Mac, signed in on the site as Pro: Profile & Store should show a Mac app card with
Download for Mac. It downloads ChromaGlass-mac-arm64.dmg; drag it into Applications over the
copy that is there, and open it. Install 1.3.692 or later: it is signed and notarised, so it
opens on a double-click with no warning, and the card and the landing page no longer tell the
way round (an older ad hoc copy, 1.3.622 or 1.3.642, still needs System Settings → Privacy &
Security → Open Anyway). On a phone the same card should say to open
the page on the Mac, and a Free or Home account should read "comes with Pro". After the next
release (Actions → Mac app → Run workflow, release ticked), open the installed app and wait a
minute: one notification should say the new version is out, the ChromaGlass menu should offer
Download ChromaGlass <version>…, and the profile card the same button. Nothing should pop up
while a projector is up. The signed release is out (1.3.692, 2026-10-27), so what is owed is the
last step: install 1.3.692, make another release, and check that 1.3.692 downloads it and
becomes the new version after a quit, replacing itself in place.

## 72. A look saved in Chrome is in the Mac app (PLAN 23.18)

Once the licence Worker is deployed with `/sync` (23.18-deploy), signed in to the Pro account:

1. In Chrome at chromaglass.art, open Profile & Store. *Cloud sync* says On and, within a few
   seconds, "Up to date".
2. Save a look, learn one control on the MIDI map, and change a tool's amount.
3. Open the Mac app, signed in to the same account. Within a minute (or at once with
   *Sync now*) the look is in the preset menu and the MIDI map is the one from Chrome. The
   projector layout on the Mac is still the Mac's.
4. Delete the look on the Mac. Back in Chrome, focus the window: the look goes, and does not
   come back after a reload.
5. On the phone, open the Account pill: the same card, readable and tappable at phone width.
6. Turn the Wi-Fi off on the Mac, save a look, turn it back on: the look reaches Chrome.

Bad: a look that comes back after being deleted, a set list replaced by an empty one, or the
plate stuttering when a sync lands mid-show.

## 73. The eight groups (PLAN 35b, 35c-8)

On the desk, press ⌘P (the panel browser) in Load-in, then in Build, and open Settings (⌘K, All settings…):

1. The panel browser's headings are Play, Pour, Feed, Motion, Chemistry, Look, Effects, Stage, in that order,
   and the desk's own panels (Cues, Rides, Recipe, Score under Play; Bottles, Dyes, Tools under Pour)
   sit under the same headings as the settings sections. In Build and Gig there is no Stage heading.
2. Settings' rail shows the same eight. Each section is where you would look for it: Film under Feed,
   Kaleidoscope under Effects, Lamp & Light under Look.
3. On the phone, More → Settings: the strip names the same eight above their tabs, and every tab still
   takes a tap.

Bad: a section where you would not look first (tell me which and where it should be), a heading that
cuts a name short on the phone, or a saved layout whose panels came back in a different place.

## 74. Squish Plate in five (PLAN 35c)

On the desk, open Settings (⌘K, All settings…) and look under Chemistry and Motion:

1. Chemistry now lists Squish Plate, Oil & Soap, Ferrofluid, Reactions and Glow, Film & Tank; Motion lists Tilt & Rock
   beside Automation and Fluid Physics. Squish Plate holds only the glass (pressure,
   shape, gap, smear, rain, viscosity).
2. Every control you used to find under Squish Plate is in one of them: Oil Tension, Oil Bodies,
   Soap Bursts, Clear Film and Polarity in Oil & Soap; the ferrofluid and the magnet in Ferrofluid;
   pH, BZ, Liesegang and the Turing pattern (it was in Lamp & Light) in Reactions; Gravity, Tilt
   Direction, Slosh and Plate Rock in Tilt & Rock.
3. The same on the phone: More → Settings, the Chemistry and Motion tabs. A saved layout that had
   the Squish Plate or Fluid Physics panel opens with them where they were; Fluid Physics now holds
   only the flow (its knobs are fewer).

Bad: a control you went looking for in the old place and could not find by the search box, or a
section with so few controls that it should have been joined to another.

## 75. One home per setting, second half (PLAN 35c-2)

On the desk and on the phone's Settings strip:

1. Motion lists **Plate Spin**: Rotation Speed, the Flick buttons, Auto Spin, Spin Rate, Beats a
   Turn, Reverse Spin, Spin Direction, Spin Wander, Spin From Music, Flick Strength and Plate Drag.
   Plates & LED (Stage) keeps only Layers, the blend, and the LED platform. In Build you can dock
   Plate Spin beside the set.
2. **Flash Limit** has one switch, in Master. Wall shows a line saying whether it is on, and no
   switch. Turn it off in Master and the Wall line turns amber.
3. Each Drive has its Impact under it: Room Drive / Room Impact in the Motion camera, Film Drive /
   Film Impact in Film, Sound Drive / Sound Impact in Sound. Shapes Impact is the only master left
   in Patches, which links to the other three.
4. Build's deck now holds Squish Plate after Fluid Physics (a layout you had saved is unchanged).
5. Songs: "Stage sequences…" is a button like the ones above it, with a list-music icon.
6. The track panel's Takes is one button that opens the Record panel, where takes are started,
   replayed and deleted.

Bad: a control you used all the time that is now in a place you do not expect, or a Build deck that
runs out of room with Squish Plate in it.

## 76. One home for MIDI on and the audio source (PLAN 35c-3)

On the desk (the phone already had one of each):

1. Settings → Sound: Source shows one line (Off, Mic, System, File, Band or Instrument) and a
   **Change in Sound…** button. The button closes Settings and opens the Sound sheet, where the six
   tiles choose. Pick Band there, reopen Settings → Sound, and the line says Band.
2. The Mic dot still lands on Settings → Sound, with the device picker under the Source line.
3. Settings → Controller turns MIDI on, picks the port in and the LEDs out, loads a factory map and
   auto-maps. Plug a controller in and check all four there.
4. The MIDI dot opens the MIDI sheet. It says "MIDI is on · <controller>" or "MIDI is off", has
   **Set up…** (opens Settings → Controller), and still teaches: Learn, banks, bindings, the picture,
   Save and Load file. It no longer has a switch, a port picker, factory chips or Auto-map.


## 77. Coloured knob caps, tool keycaps, a snail and a hare (PLAN 35d)

On the desk (Build, with Recipe, Fluid Physics, Lens and Tools open):

1. Every knob's cap wears the colour of its group: Play off-white, Pour blue, Feed orange, Motion
   green, Chemistry teal, Look yellow, Stage grey. The same colour is the small tick before a panel's
   title and the dot on a Settings rail heading. Violet still means on and red still means live; no cap
   should read as either.
2. Speed and Evolve Speed (and Gel Speed, Chase Speed, Kaleido Spin where you pin them) are drawn
   exactly like every other knob and slider: no snail or hare. The owner asked for the animals to go on
   2026-12-22 ("the sliders should all be the same"), so a pace slider's track, ends and thumb now line
   up with the one beside it.
3. The Tools panel is ten keycaps: a drawn picture, the name, the letter in the corner. The held tool
   is lit violet and sits 2 px lower. Press a letter on the keyboard and the held key moves.

On the phone: the dock's ten tools carry the same pictures (the held one lit and 2 px lower); Motion's
Evolve speed and Play's Speed are the same full-width track as every other slider, and the thumb takes
its group's colour.

Bad: a cap you read as "on" or "live", a colour you cannot tell from its neighbour at arm's length, a
picture that does not say what its tool does, or a speed slider shorter or taller than its neighbours.


## 78. Bottles that tip, drops that fall, a bulb in kelvin (PLAN 35e)

On the desk (Build, with Bottles open) and in Settings:

1. Pick a bottle. It leans forward once, with a little overshoot, and stands still; its outline and name
   stay lit violet. Pour with it for a minute: its level sinks as the plate fills toward the Dye Budget,
   and rises as the plate empties. Lower Dye Budget and the level drops sooner; raise it and it holds. The
   other bottles stand full.
2. In Settings, Viscosity (Squish Plate): hover **thin** and a small drop forms and falls in under a
   second; hover **thick** and the drop hangs and strings out for about five. Choosing one runs it once.
   At rest each is a drop hanging at the lip.
3. In Settings, Lamp & Light, Lamp Warmth has a bulb at the left. At 0 it reads 6500 K and glows white;
   turn it up and it falls to 5100 K at full, the filament going from white to cream. The figure is the
   temperature of the grade the slider applies to the picture, not a label.

On the phone: the Dye sheet's picked bottle leans and shows its level, and the dock's dye button holds the
bottle in hand, leaning while the sheet is open. Settings has the same drops and bulb.

Bad: a level that sits still while the plate fills, a lean that keeps moving, a drop that falls in the same
time on both buttons, a bulb whose number does not follow the slider, anything that moves with reduced
motion on, or a violet or red that is not "on" or "live". Decide too: the 5100 K top is what the grade does
today; if you would rather it reached a 3200 K halogen, that is PLAN 35e-2.

## 79. The Splodascope, and Film Hold (PLAN 28k)

Open the Splodascope look on the lamp, with the owner's photograph beside it (in the project's
shared files, `references/splodascope-2026-10-25.png`).

1. A crowd of round drops of yellow, green, red and magenta oil in a cobalt water, from small to
   cells a fifth of the plate across, a few with a drop of another colour inside a ring of water.
2. Leave it a minute: drops press against one another and stay two, with a thin dark wall between
   them. Some merge, slowly; the crowd should still be a crowd after a minute, not a few big blobs.
3. With music: a kick presses the glass and now and then breaks a wall so two neighbours run
   together. Nothing moves the frame as a whole.
4. Settings → Oil & Soap → Film Hold to 0: the drops run together within a few seconds (that is the
   plate as it was). Back to 1: the drops laid from then on hold again.

On the phone: the look in the list, and Film Hold under Oil Bodies in Settings → Oil & Soap.

Bad: walls between drops so thick the crowd reads as a lattice; drops that jitter against each
other; colours going brown or black inside the drops; or a crowd that has merged into blobs within
half a minute with no music playing.

today (widened in §80).

## 80. Lamp Warmth reaches a 3200 K halogen (PLAN 35e-2)

In Settings, Lamp & Light, on any look with some colour on the plate (the bulb is also on the phone's Settings):

1. Lamp Warmth now runs from 6500 K at 0 to 3200 K at the right-hand end, and the bulb's figure follows it, even
   steps of colour all the way. The old 0 to 1 is the first quarter and looks as it did.
2. Drag it slowly to the end. The picture should go from white through cream and amber to the orange of an old
   overhead projector's lamp; blues and violets should die away first, as under a real tungsten lamp, and reds
   and oranges hold. The warm end is dimmer on purpose; Exposure brings it back.
3. Bad: a jump or a band as you drag, a look that changed colour with the slider where it was, a bulb figure that
   does not follow, a dark corner that gets worse beyond the old end (the vignette is meant to stop at 1).
4. Decide: Home Movie (0.45) and Velvet Underground (0.25) kept their colour. Try Home Movie at 2 or 3, which is
   what an old projector's lamp is; say if you want it, and if you want the end held at the same brightness
   instead of dimmer (PLAN 35e-3).

## 81. Tape reels, a tap pad, a VU needle, a lens cap, a strobe ring (PLAN 35f)

On the desk and the phone, with a band or a microphone playing:

1. Press R (or Record). Two small reels appear in the button beside the clock. The left one starts full and
   turns slowly, the right one starts bare and turns about twice as fast; over several minutes the left
   empties onto the right and the two turn rates come together and cross. Stop and they stop. On the phone,
   the Play screen's Record pill shows the same two reels, still while it waits, turning while it records,
   the clock under them, and the pill is red while it runs.
2. Settings, Audio Input, Tempo: tap the Tap pad four times. The four pips fill, the tempo shows in segment
   digits, and a small light on the pad blinks on the beat you tapped, staying with your tap if you tap a
   fifth time a little late. On the phone it is in the Sound sheet. Listen clears it.
3. The Sound sheet (desk and phone) has a small dial. With a source playing, the needle swings up on each
   kick, about a third of a second to arrive and a soft fall; stop the sound and it lies on its stop; unplug a
   USB input and the dial says "deaf". It is the only thing here that moves with sound.
4. Blackout (header on the desk, Settings, the remote, Draw): off it is a bare lens; on, a cap snaps over the
   lens once and the button is solid red. Draw's off state is no longer red. The remote has one Blackout now,
   in the bar under the thumb.
5. Settings, Plate Spin, above Auto Spin: a ring of dots. In Rate it turns at the dish's speed. In Tempo
   with a tempo tapped or heard, and Beats a Turn at 16, the dots stand still while the dish turns. Set
   Beats a Turn to 48 and they creep backward slowly (the alias). Off, the ring is dim and still.

Bad: reels that turn at one speed, a beat light that drifts off your taps, a needle that jumps or sticks
after the sound stops, a cap that is red when the room is lit, a ring that turns while locked, anything that
moves with reduced motion on (the reels and ring stop and the needle shows the number instead), or a violet
or red that is not "on" or "live". Decide too: the VU dial is the plate's own 0 to 100 volume, not decibels
(PLAN 35f-2).

## 82. Looks as slides in a tray (PLAN 35g)

On the desk and the phone:

1. Click the preset name at the top left. Every look in the menu is a small square slide: cardboard mount, one
   clipped corner, a landscape window with the look's two colours on the film. The slide is the same cardboard
   on every row; the look you are on keeps its violet row, nothing about the slide itself changes colour.
2. Open the set list. Each row is a slide where the little colour square was. Cue a look: the cue bar shows the
   one on stage as a slide, a round tray to its left, and the cued one as a slide behind the arrow.
3. Press Go. The tray clicks one slot, a quick turn with a small overshoot, and settles; nothing else moves.
   Go to a look earlier in the list and it clicks back; to a look far away and it still clicks only one slot.
4. On the phone: the look button at the top shows the slide, the look's name and a small tray that clicks
   when the look changes. The Looks sheet lists slides. On the Play screen the Looks strip is a row of slides
   you flick; each flick stops on one slide (it cannot coast past several), the one up has the violet ring and
   its name in the lit chip, and the tray beside "Looks" clicks when you tap one.
5. With reduced motion on, the tray does not turn.

Bad: a slide whose mount turns violet or red, a tray that spins freely or turns on the beat, a strip that
coasts past slides, a ring clipped at the slide's corner, a click that is a slide-sized jump of the layout, or a
tray on a screen that shows no look. Decide too: ten slots on the drum, a real tray has eighty (PLAN 35g-2).


## 83. The Mac app opens only on a Home or Pro licence (PLAN 23.17d)

After the next Mac release (Actions → Mac app → Run workflow, release ticked), on a Mac:

1. Install the new app over the old one and open it. If this Mac already had a key, the show opens at once,
   with no screen in front of it. Otherwise a sign-in screen is drawn where the plate would be, and nothing
   plays behind it.
2. Sign in with the email and password of an account that has bought nothing. The screen asks you to confirm
   your email if the account is new, then offers Buy Home and Buy Pro. The show does not open.
3. Sign out, and choose Continue with Google. Your own browser opens on the app's address (localhost), you
   sign in there, that tab says you can go back to the app, and the app's window opens the show by itself
   within a few seconds. The tier in the profile sheet is the one you bought.
4. Quit, turn Wi-Fi off and open the app again. It still opens straight to the show.
5. With the app open, open `http://localhost:` and the app's port in Chrome on the same Mac. Chrome shows the
   same sign-in screen, not the show.

Bad: the show visible for a frame before the sign-in screen, a Google sign-in that opens inside the app's
window and is refused, a browser tab that signs in but the app never notices, a licensed app that asks again
with Wi-Fi off, or Chrome on localhost playing the show free. Decide too: offline, a refunded key keeps working
until the app next goes online (no grace period, PLAN 23.17h).

## 84. Home Movie on a Super 8 lamp, and the warm end as bright as the white (PLAN 35e-4)

1. Open Home Movie. It should now be the amber of a home-movie projector, lamp reading 3560 K (Settings, Lamp &
   Light), with orange and coral held and the teal gone dark and quiet, not a brown wash.
2. Drag Lamp Warmth from 1 to the end on any look. The picture should change colour and not get darker; before, it
   lost a third of its light by the end. Exposure still dims it if you want a dim lamp.
3. Bad: a bright red or coral that goes flat and clipped at the warm end (the red is multiplied up to 1.36 at Home Movie, 1.48 at the end), a step
   in brightness at 1, or Velvet Underground, Lucky or any look under 1 that changed.
4. Decide: is 3 (3560 K) the right amber for Home Movie, or the full 3.75 (3200 K)? And is the red clipping on
   hot reds acceptable, or should the end hold only half the brightness back?

## 85. The colour cartoons (PLAN 14ac, 14ac-4) — withdrawn 2026-11-13: the shelf is gone (14ag)

Five cartoons in colour on the Cartoons shelf (the desk's Dye panel, the phone's dye sheet), marked "colour":
Fiddlesticks, Jack Frost, Balloon Land, Somewhere in Dreamland and Gulliver's Travels.

1. **Pour** Jack Frost on Classic, then on a pale look. The dye should be the picture's own colours (the blues of
   the winter forest, the orange of the autumn), not grey.
2. **Film** Balloon Land and Fiddlesticks with Film Mix at its default and at full. Fiddlesticks is a two-colour
   print, orange and teal with no true blue or yellow; say whether it reads as a feature of the plate or as a
   brown wash (14ac-5).
3. **Gulliver's Travels** is 74 minutes. Pick it on the phone over mobile data: it should start within a few
   seconds and not stall, since the file streams. Say whether a feature is wanted on the shelf at all (14ac-6).
4. Bad: a colour cartoon that pours grey, Pour or Film that does not start on a colour one, or a picture so
   muddy at 384 px that you cannot tell what it is.
5. Decide: do you want the palette to tint them (Film's grade can already), and is there a colour cartoon you
   expected that is not here?

## 86. The tabs across the top are yours (PLAN 8-tabs)

1. Open the desk on a laptop. The chips should read Perform, Sequence, Setup, with a pencil beside them. Perform has
   the set list, bottles, rides, dyes, tools and the knobs Build had; Sequence the set list, Songs, Sequences and the
   score; Setup the controller, Sound, Music & Drone, the Wall and Mapping.
2. Press the pencil. Rename Setup to the venue's name, move it first, add a New tab and put two panels on it with
   + Panel, then reload: all of it should come back as you left it. Delete the new tab (two presses), and "Put the
   shipped tabs back" puts the three back.
3. On the phone: More › Tabs shows the same three, each tab's panels stacked; Setup's Wall and Sound draw in place,
   Perform's bottles and set list are buttons to the phone's own Dye and Looks sheets.
4. Bad: a control you used under Build, Gig, Load-in, Sequence or Sound that you cannot find now on any tab or in
   + Panel; the pencil's list hanging off the screen; a renamed tab losing its panels.
5. Decide: are the three defaults the right split, and is anything on Perform too crowded at 1280?

## 89. The site's security headers (PLAN 19ag)

`firebase.json` now sends a Content-Security-Policy that blocks framing and `<object>`/`<base>` tricks (enforced), a
fuller policy that only logs (report-only), Referrer-Policy, Permissions-Policy and nosniff. Nothing should look
different. The things to try are the ones a policy can break and the cloud cannot reach.

1. After the deploy, open https://chromaglass.art with the browser console open (Cmd-Option-J) and clear it. Sign in
   with Google (the popup), then with an email link or password. Both should work as before.
2. Play a song from the music shelf, open Lyrics, use Song ID, the buy links, the licence key box and a Send of the
   crash report. Open a cast window and the remote on a phone.
3. In the console, lines that begin "[Report Only] Refused to ..." are the policy telling us what it would block if it
   were enforced. Copy them to the thread: each one is an address to add before 19ag-2 turns it on. A line that begins
   "Refused to ..." without "[Report Only]", or a sign-in, song, cast or video that fails, is a bug in this PR.
4. Bad: any sign-in, song, cast, remote or video that stops working.
5. Decide: are you happy to leave the full policy on report-only until the console is clean?


## 87. System audio and Ambient TV mode in the Mac app (PLAN 23.8)

`npm run desktop` verifies that clicking **System audio** in the Mac app intercepts `getDisplayMedia` with no tab picker and routes the System audio pipeline to the ear (using `CHROMAGLASS_AUDIO_TAP=1`, since `CHROMAGLASS_OFFLINE` skips macOS's TCC screen-capture prompt). The real ScreenCaptureKit loopback path needs macOS permission and a streaming app playing on the Mac:

1. Open the Mac app, open **Sound**, and pick **System audio** (where the browser shows **Another tab**). No browser tab picker should appear; on the first run macOS asks once for Screen & System Audio Recording permission.
2. Play an album in a streaming app (Apple Music, Spotify, or another app on the Mac). The sound bar in the Sound panel and the plate's motion (kicks, bass, swell) should follow the album in stereo with no microphone bleed from the room.
3. Quit and reopen the Mac app while the album is still playing: **System audio** is remembered across launches in the Mac app and resumes without asking for a tab.
4. Turn on **Ambient TV mode (cool & quiet)** from the Sound panel, from **Show → Ambient TV Mode (Cool & Quiet)** (`Cmd+Shift+A`), or from the phone's Play sheet tile: the plate steps at 30 Hz, caps display draws at 60 Hz (`DrawGate`), and stays at or below the opening rung so the Mac stays cool and quiet over a long listening session.

## 88. The plate does not stutter now and then (PLAN 14aa)

Play any look for five minutes on the laptop, then with the wall up, the way a show runs. Watch
the liquid's own motion, not the music's: before this, a plate on a machine with room to spare
could stop for a frame and jump two, in bursts of a second or two a few times a minute, worst on a
120 Hz screen. It should glide evenly the whole time. If it still hitches, say roughly how often,
whether the wall and the laptop hitch together, and whether the hitch is the liquid or the whole
picture (the second is a dropped frame, a different thing). Also say if the quality ever visibly
steps down and back up again: it should do that once at most, early, not every minute and a half.

Measured: `npm run cadence` (the old loop, modelled, stopped or doubled the liquid on 7–40 % of
frames on 60, 59.94 and 120 Hz displays, by the median of nine seeds; the new clock on none, and
it keeps time with the wall up at another refresh rate); `npm run encode` (a step's garbage 506 KB → 31 KB);
`npm run rungs` (a rung the machine cannot hold retried 38 times in half an hour → 10).

## 90. The game controller's ring, and the ear after its detectors changed (PLAN 14ab-7, 14ab-8)

Both are meant to look and sound as before; this is the look at that, on a real pad and a
real song. (§88 is the stutter, §89 the headers.)

1. Plug in or pair a controller. Push the left stick: a ring should follow the plate under it, as smooth as the
   mouse's pointer, and swell and tint when you hold the right trigger. Let go and it should fade after about
   two and a half seconds. On the phone nothing changes (no ring without a pad).
2. With the pad connected, open the Perform desk's clock and the meters: nothing else on the page should be
   busier than with the pad unplugged.
3. Play a song with clear drums. The kick and snare triggers (Sound › patch bay, the plate's kick bloom) should
   land on the same hits as before this change: the readings are the same to the bit on the checks' songs.
4. Bad: a ring that lags behind the stick, jumps to a corner when it first appears, or stays after the stick is
   released; a beat that used to fire and does not.

## 91. The wall's "isn't full screen" chip goes when it should, and can be hidden (PLAN 14af)

The chip at the top of the desk that says the wall window isn't full screen. It used to be
stuck there, unexplained, with no way to close it.

1. Send to wall with a projector (or a second screen) connected. The wall should fill its
   screen by itself, and no chip should show on the laptop.
2. Click the wall and press Escape. Within half a second the laptop should show "The wall
   window isn't full screen, so its title bar shows on the wall". Click **Make it full
   screen**: the wall fills again and the chip goes.
3. Escape on the wall again, then in the Mac app use the wall window's green button instead:
   the chip should go too (the window's own full screen has no title bar in the app).
4. Escape once more and click the chip's X: it should stay away until a new wall window is
   opened, even though the wall is still framed.
5. Bad: a chip that stays up over a wall with no title bar; a button that does nothing and
   says nothing; an X that comes back a second later.

## 92. The live stream, to an unlisted YouTube broadcast (PLAN 37x-4b)

The lab streams to its own server and measures the stream; only a real platform can say it
takes ours, and only a camera can say the sound and the plate agree after the Mac's
system-audio path. Unlisted, never public, until you say so.

1. In YouTube Studio, Go live → Stream, an **unlisted** broadcast; copy the stream key. Open the
   Mac app, the console (View → Toggle Developer Tools), and `docs/live-show.md`'s four lines
   with that key. Within thirty seconds Studio's preview should show the plate, "Excellent
   connection", no dropped frames in `__cgLive.state()`.
2. Open the album in Qobuz or YouTube Music with the app's sound source on *System audio*.
   Watch the broadcast on a phone (it runs twenty or so seconds behind): a hit in the music
   should bloom the plate right after the hit, as it does on the laptop, not before it.
3. Clap once in front of the laptop's camera with the microphone as the source: in the
   broadcast, the clap and the plate's bloom should fall together within a frame or two.
4. Stop with `__cgLive.stop()`; the broadcast should end cleanly in Studio within a few seconds.
5. Bad: Studio never shows a picture (the key or the RTMPS path), the sound runs ahead of or
   behind the plate by more than a frame or two (the Mac's clock, the plan's note under
   37x-4b), frames dropped with a good upload, or the app's frame rate falling while live
   (`npm run stutter`'s two-step frames, 37x-4c).
6. Several at once (37x-4c), with whichever second account exists (Twitch, Kick, a Facebook
   Page; or a second unlisted YouTube stream): keep both keys in the store, then
   `await __cgLive.start({ destinations: [{ name: 'youtube', url: 'rtmps://a.rtmps.youtube.com/live2', keyName: 'youtube' }, { name: 'twitch', url: 'rtmps://live.twitch.tv/app', keyName: 'twitch' }] })`.
   Both previews should show the plate; `(await __cgLive.state()).transport.destinations`
   gives each one's kbps, seconds behind and dropped frames. `measuredAt` should read
   `server` for YouTube (it acknowledges what it receives; if it reads `socket`, the
   seconds-behind figure only sees the Mac's own buffer: say so).
7. If Instagram or TikTok live is open to the account: add a destination with
   `orientation: 'portrait'`. On a phone it should fill the screen with the middle of the plate,
   sharp, not squeezed; the landscape one beside it unchanged.
8. Turn the Wi-Fi off for ten seconds and on again while live: each destination should come
   back on its own within half a minute (`reconnects: 1`), the broadcast resuming, not a new
   one. A wrong key on one destination should fail that one alone, once, with the
   platform's words, while the others stream.
9. The panel (37x-4d), instead of the console: + Panel → Live Show. Add the unlisted YouTube
   broadcast (paste its key; the field should empty and say "Key kept"), press **For tests**
   on it, and **Test**: the same picture as step 1. Add a second destination, leave it on,
   and press **Go live**: it should ask "Go live to …? Press again" and do nothing until the
   second press (use the unlisted one turned on, not a public key). While live, each row
   should show its Mb/s and seconds behind; on the phone remote a red Live chip with the
   clock on Draw and Controls, and two taps on it should stop the stream on the Mac. After
   a stream, the line under the buttons should name the upload the stream carried.

## 93. The rig, with free programs: OSC, Art-Net, MIDI, Ableton, Resolume (PLAN 34a-7f)

`npm run rig` plays every part of a rig with sockets of its own: an OSC sender, a fixture, a
lighting desk, a controller and a DAW's clock, against the real show server with a Pro key. It
cannot say that the programs a buyer owns send and read what it does. One sitting, about an
hour, all free. Install first: **QLC+ 4** (qlcplus.org, open source), **TouchDesigner**
(derivative.ca, the free Non-Commercial key with a Derivative account), **Ableton Live 12
trial** (ableton.com/trial, 30 days, an Ableton account), **Resolume Arena demo**
(resolume.com/download, a watermark and a spoken reminder, no time limit), **Protokol**
(hexler.net, free), and for the video route **OBS** with **DistroAV** (`brew install --cask
distroav`, which asks for the free NDI runtime). Syphon, NDI and Ableton Link out of the app
are "on the way" on `/pro`, so there is nothing of ours to test there yet (no Syphon Simple
Client or LinkHut this time).

0. In the repo on the Mac: `npm run rig`. Every line ok, including the two the cloud skips
   (the plate's colours on the fixture, and an OSC blackout blacking out the rig).
1. **OSC in, from TouchDesigner.** Mac app → Show → OSC input → *This Mac only*. In
   TouchDesigner add an **OSC Out DAT** (network address 127.0.0.1, port 9000), then in the
   Textport: `op('oscout1').sendOSC('/chromaglass/setting/audioImpact', [0.8])`. Sound Impact
   on the Design desk reads 0.8. Then `sendOSC('/chromaglass/action/blackout-toggle', [1])`:
   the plate goes black, sent again it comes back; and `sendOSC('/chromaglass/dye',
   ['#ff8800'])` makes the dropper orange. Bad: nothing moves (the Show menu, the port), or a
   value arrives scaled wrong.
2. **OSC in, from Resolume.** Arena demo → Preferences → OSC: output on, 127.0.0.1, port 9000.
   Shortcuts → Edit OSC, a new preset, click a layer's opacity slider, tick OSC *output*, pick
   *custom* and type `/chromaglass/setting/audioImpact`. Move the slider: Sound Impact follows.
   Say whether the custom address was there; if Resolume can only send its own addresses, the
   page's "send it from Resolume" needs a line on how (PLAN 34a-7g).
3. **Art-Net out, into QLC+.** Quit the app, then start it from Terminal so it reads the
   settings (34a-7c: there is no panel yet):
   `ARTNET_HOST=127.0.0.1 ARTNET_FIXTURES=4 /Applications/ChromaGlass.app/Contents/MacOS/ChromaGlass`.
   QLC+ → Inputs/Outputs → universe 1: tick Art-Net *Input* on 127.0.0.1 and *Passthrough*;
   open the **DMX Monitor**. Channels 1–12 should move with the plate's colours (four RGB
   fixtures), dim when the glass thins, and go to zero on a blackout. Bad: all zero on a full
   plate, colours that lag the screen by more than a beat, or channels out of order.
4. **Art-Net in, from QLC+.** In QLC+ untick universe 1's Art-Net input (it holds port 6454)
   and tick Art-Net *Output* to 127.0.0.1 instead. Start the app from Terminal with
   `ARTNET_IN=1:audioImpact` and no `ARTNET_HOST` (with both, the app ignores the universe it
   sends on, which here is QLC+'s universe 1, Art-Net 0). In QLC+'s **Simple Desk**, move
   channel 1: Sound Impact follows, 0 to 255 as 0 to 1.
5. **MIDI clock and CC, from Ableton.** Audio MIDI Setup → MIDI Studio → IAC Driver: *Device is
   online*. In Live → Settings → Link, Tempo & MIDI: IAC Driver Bus 1 output, **Sync** and
   **Track** on. In the app, Settings → Inputs → Controller: MIDI on, input IAC Driver Bus 1;
   Settings → Sound → Tempo: MIDI clock. Press Play in Live at 128 BPM: the app's tempo reads
   128 within a few beats, and Stop in Live stops the show. Change Live's tempo to 100: the app
   follows. Then a MIDI track sending to IAC with a CC lane; MIDI-learn it to a control in the
   app and play: the control rides the automation, on the bar it was drawn on.
6. **MIDI out, into Protokol.** In the app's MIDI section pick IAC Driver Bus 1 as the LED
   output too; open Protokol's MIDI tab. Moving a learned control from the screen sends one CC
   per change on that control's number (not a stream, and nothing while your hand is on it).
7. **Video into Resolume.** OBS: a Window Capture of the app's projector window, then Tools →
   DistroAV NDI Settings → Main Output on. In the Resolume demo's Sources, the OBS NDI source
   appears; drop it on a layer: the plate plays in Resolume at full frame rate. This is the
   route `/pro` gives for Resolume, MadMapper and TouchDesigner until Syphon and NDI ship.

Write down, per step, ok or what you saw. A step that fails is an item in PLAN §34a-7.

## 94. The melody walks across the plate (PLAN 24.3-place)

Aurora Borealis and Oil & Water now let go of a drop for each note of a tune, low notes on one side of the plate and
high notes on the other. Melody Walk is in the desk's Show section (beside Kick Bloom) and the remote's sliders, 0 on
every other look.

1. Load Oil & Water, play a song with a clear lead (a piano, a voice, a synth line) through the microphone. A bead
   of amber oil should land for most notes, left for low and right for high, a harder note a bigger bead; a tune
   that goes up and comes back should draw there and back.
2. Load Aurora Borealis with the same song: jade and lavender drops along the top of the curtains.
3. Turn Melody Walk to 0 on each: no drops. Turn it up on Classic: a row of drops across the middle.
4. Play a song with only drums: nothing should land. A song with a loud kick under a lead: the lead should still
   land (about two notes in three; 24.3-place-2).
5. Bad: a drop that lands a note late (a tenth of a second is the design), a drop for every kick or snare, drops
   that all pile up at one end, or the plate filling with oil from a long song.
6. Decide: is the line in the right place on each look, which looks want one next, and should the music's colour
   (True Synesthesia) move to the finer pitch (24.3-place-4)?

## 95. Ableton Link with Live (PLAN 13.5-link)

`npm run link` plays a Link session against the show server with a stand-in for Live written
from the same reading of the protocol, so only Live can say the two agree.

1. Live and the Mac app on the same Mac. In Live, Preferences → Link, Tempo & MIDI → Link on,
   and the Link button in the transport bar lit. In the app, Settings → Sound → Tempo → **Link**.
   Within a second or two the line beside it says "following 1 app", the tempo readout says
   Live's tempo and "Link", and Live's transport bar says **1 Link**.
2. Play a four-on-the-floor clip at 124. The plate's kicks should land with Live's kick, the
   same way a MIDI clock's do; Beat Lead at 0. Change Live's tempo to 132 mid-clip: the readout
   follows within half a second and the kicks stay on the beat.
3. With the app open *first* and Live opened after: Live keeps its own tempo (the app must
   never hand Live its 120).
4. On two machines on the same Wi-Fi (Live on one, the app on the other): as step 2.
5. Link off: Live's count goes back to 0 within a second, the readout to "listening".
6. Bad: "looking for a session" for more than a few seconds with Live's Link on (a firewall
   prompt for the app, or the protocol), kicks a steady few milliseconds early or late (the
   clock offset), Live's tempo changing when the app joins.
7. (13.5-link-one, 2026-11-01) A look with Accent the One up: the plate's heaviest kick lands on
   Live's bar line from the first bar, not after a few bars of listening, also when the song's
   own downbeat sounds weak.
8. (13.5-link-transport) Start a Sequence, switch **Play/Stop** on beside Link, stop Live: the
   Sequence pauses; play Live: it resumes. With Play/Stop off, Live's stop changes nothing.
9. (13.5-link-menu) Show → **Ableton Link (Pro)** in the Mac app switches Link as the button does,
   and its tick follows the button. (13.5-link-rescan) Switch Link on with the Wi-Fi off, then turn
   the Wi-Fi on: Live on another machine is found within half a minute.

## 96. Colour that answers the music (PLAN 25i)

Three looks now take their colour from the music without a hue being turned. `npm run areacords`
holds the arithmetic and the plate in the lab; only a real plate says whether it reads as music.

1. Load **Poster, 1969** and play a song with a clear lead (a voice, a synth line, a piano) through
   the microphone. The kick pours into the left shape; the colour of each pour should follow the
   tune: notes C to D# orange, E to G ultramarine, G# to B purple. A tune that moves should leave
   a run of colours in the shape; a held note, the same colour pour after pour.
2. Load **Red Cabbage** with a song with drums. Each snare should bloom pink in the left well and
   each kick turn the right well green, with no pink or green paint poured: the colour should come
   up through the violet where the drop landed and spread as the liquid moves. Where the two
   meet across the middle they should go back to violet.
3. Load **Chemical Clock** with the same song. Each kick should start a ring in one of three
   places (upper left, upper right, bottom), taking them in turn; a ring passing through a place
   should hold back the next touch there until the gel recovers.
4. Bad: Poster's colour changing on the drums rather than the tune, a pour that changes colour
   halfway (a pour keeps the bottle it was picked up with), Red Cabbage's wells saturating to one
   flat colour within a minute, or Chemical Clock's rings coming so often they wash the spirals out.
5. Decide: which other looks should hear the note (25i-1), and whether Chemical Clock wants the
   snare and hats touching places of their own as well.
6. After the fixes filmed on the Mac (25i-6): Poster's kick pours should now show in the left shape
   on a plate already at its fill; Red Cabbage's acid well should stand on the left on every night
   (the dish set square), its pink deepening to red only as far as vinegar goes and the green to
   yellow-green, with a run of colours across each front; Chemical Clock's gel should keep turning
   while the song plays, a ring from each kick's place and from the bottom place on each snare.

## 97. The oil beads drawn on the GPU (PLAN 14ab-6)

The beads' mask is drawn by the plate now, not by a canvas and an upload. `npm run beadmask`
holds the drops to the CPU's drawing to a level, but the rings' edges were the canvas's
antialiasing and are now each pixel's coverage, so an edge can sit a few levels apart.

1. Fillmore with Oil Beads at 0.8 and Drops at 0, then Drops at 1, a minute of each with
   music. The beads should look as they did: rings with a thin dark rim, drops with their
   colours, walls and passengers. Nothing should flicker, lag a frame behind the flow, or
   draw a bead where none is.
2. The closeup at 3x on a crowd of rings: their rims should be as thin and even as before,
   with no staircase of dark squares round the edge (droplens's old fault).
3. The governor's readout with Drops at 1, before this change and after if you have the
   last build: the frame should be cheaper, most on the busiest crowds.
4. Bad: a stripe or square of mask missing (a tile the list did not reach), drops drawn
   upside down against the flow, a passenger outside its drop.

## 98. The projector's light: the lamp lever (PLAN 38a)

`npm run lampfield` proves the law on a bare lab stage; only the Mac at 60 fps says how it
looks on a moving plate. The Hot-Spot is now a projector's lamp lever: the plate is never
brighter than the lamp, and nothing in the light moves.

1. Any look, Hot-Spot 0: the plate looks as it did before this change, to the eye.
2. A look that sets Hot-Spot (Sunburst at 0.8, the looks at 0.4 or 0.5): the middle is no
   longer lifted and warm; the corners fall away a little at 0.4, a lot at 0.8. Raise Lamp
   Motion to 1 on a still plate: the light on the stage stays put (only the gloss moves).
3. Hot-Spot 1 on a light look with Lamp Ground up: a lit middle, dark sides, and a faint
   coloured edge where it falls away (the condenser's glass), not a soft Gaussian.
4. Second Lamp 1 with Hot-Spot 0.7: one side lit a little more and a little cooler, the
   middle still white.
5. Bad: a look that relied on the old lift now reads dim in the middle (say which), or the
   edge colour reads as a painted ring rather than glass.

## 99. Nothing on the plate makes light (PLAN 38h)

`npm run nolight` shows each painted light gone in the lab; only the Mac at 60 fps shows
whether the looks still read. Every change darkens or leaves alone; none brightens.
Filmed before and after on the owner's Mac (2026-10-31) and judged from the phone page:
"Looks great". One change came after the film: on the lamp-ground looks (Chemical Clock,
Lava Lamp) the pigment's grain in the body now reaches the lamp as dye (item 6).

1. Microdroplets up on any look (Settings → Look): the hundreds of tiny beads are now small
   clear lenses with a dark ring, no white dot. In the closeup (camera), a brighter middle
   and a thin contact line.
2. A look with oil (Oil on Water, Clock Glass): at Focus's middle the oil's body is no longer
   a touch brighter than the water. Turn Focus up and down: a bright and a dark caustic
   round each oil body, swapping sides as Focus passes the middle.
3. Gel Wheel up: the lamp goes the gel's colours and darker, never brighter than the bare
   lamp; a deep red gel passes little green or blue.
4. The looks with Glossiness set (twelve, 0.12 to 0.5; Ferro Paint highest, then Velvet
   Underground and Splodascope): the dye no longer reads as lit domes; flat colour stays
   flat and edges and ripples darken a little more. Glossiness 1 by hand is now four times
   the real relief, the strongest it goes.
5. Dish Vignette and Dish Spread: the rim is a thin dark line, not a warm bright one.
6. No grain on the plate with the camera off; with the camera or a film stock on, the
   grain is theirs as before. On Chemical Clock and Lava Lamp the dye's body keeps a fine
   mottle of more and less pigment, which is the dye's own grain and not the plate's.
7. Bad: a look that went dull or flat where it had sparkle the owner liked (say which, and
   Glossiness can be turned up past where it was: it now steepens the real surface), black
   doughnut droplets that read as dirt, a caustic ring that looks drawn.

## 100. Every dial from very gentle to very extreme (PLAN 27h-1)

Twenty-five dials go further than they did (the list is in PLAN 27h-1). The looks have not
moved: every look's own value is where it was, so a look should open exactly as before.

1. Any look, each widened dial at its first step and at its top, with music. The first step
   should be barely there; the top should be more than nature, never black, one flat colour or
   frozen. Magnet Strength at 3 over ferrofluid should stand the spikes up full, which 1 never
   did at the default height. Saturation at 0 is a grey plate.
2. The curved dials (Gel Speed, Film Grain, Grain Size, Gate Weave, Grain Fineness, Shot Length,
   Bass Boost, Evaporation, Flick Strength, Evolve Speed, Plate Rock, Kick Bloom, Hue Journey,
   Macro Zoom): the look's own value should sit a third or so along the slider, not hard
   against the left stop, on the panel, a pinned desk fader, the phone and a MIDI fader alike.
3. Evolve on for five minutes: it should wander the widened dials no further than before.
4. Bad: a dial whose top does nothing more than the old top did (a clamp left behind), or a
   plate that blows up at a top.

## 101. Film Physics: the rainbow or a real soap film's colours (PLAN 38m)

`filmPhysics` mixes the thin-film colour from a plain rainbow (0, every look today) to Airy's
colours of a real soap film (1). No look sets it. Six looks are photographed at 0 (left) and 1
(right) in the project's shared files, `film-physics-38m/` (`contact.png` has all six).

1. Open Soap Film, then turn Film Physics to 1 (Design desk, camera group). The thin dye's
   fringes go from loud multi-hue rings to straw, gold, olive-grey and blue-grey: what a real
   film shows, and quieter (saturation 0.137 to 0.116 on the lab's plate).
2. Macro Bead, Lacing Run, Oil & Water: zoom to a bubble. Its film tint changes from lilac and
   pink to the soap film's own colours; small on the projected plate, plain in the closeup.
3. Pick per look: keep the rainbow, take the real colours, or something between. A look that
   should be real by its name (Soap Film) is the first candidate for 1.

## 102. Every edge lit from beneath (PLAN 38h-2)

`npm run nolight` lines 9 to 12 show the light from above gone in the lab; only the Mac
shows whether the closeup still reads. Most of it is the closeup (the macro camera): the
projected plate changes only where a look has the Second Lamp (its glint on bubbles is gone)
or dyed beads on the lamp ground (a filter now, darker).

1. Zoom into any look with bubbles: each bubble is a dark ring round a clear middle, as a
   bubble photographed over a light box is; no white dots, no lit crescent.
2. The closeup with Macro Cells and Macro Relief up: every cell a dark ring, no white glints,
   no lit side. Macro Relief turns the rings from nothing to bold.
3. Lamp Motion and Light Play moving: no edge in the closeup follows the lamp any more.
4. Bad: a closeup that went dull where its sparkle was liked, or cells that read as black
   holes; Glossiness steepens the surface the relief reads.

## 103. Depth in the closeup's bubbles (PLAN 38h-7)

`npm run closeupdepth` checks the optics in the lab; only the Mac shows whether the closeup
now reads in depth beside the photos (drops/references).

1. Zoom into any look with bubbles: each bubble a bright clear middle, the colour round it
   squeezed into its rim, a thin dark band, and light again at the very edge.
2. Light Play from 0 to 1: a soft glint grows on each bubble's top-left side; the projected
   plate does not change.
3. Bad: bubbles that read as white holes, or a glint that looks pasted on.
4. (Part 2) Zoom all the way in on a small bubble: its rim a clean circle at any zoom, no
   square corners or steps; a small bubble's middle the liquid's colour, paler, with a
   bright glint; a big one's middle the clear lamp.

## 104. The dials held inside the solver go further (PLAN 27h-2)

Swirl, Dye Weight and Heat Spread now run to 2, Pushes Dye to 1.2, Drop Height to 2, Background
Loop to 1.4 and Glass Smear to 3; Momentum's lasting current keeps up to 0.999 of itself a step
(its dial was already 0.8 to 1). Before, the solver held each at its old top, so the far end of
these dials did nothing. Every look opens as it did: the fourteen looks whose Glass Smear sat
under the old 0.2 gate (and so smeared nothing) now say 0.

1. Each at its top, on a look that uses it, with music: Swirl at 2 should curl the flow into
   more and tighter eddies than 1 and settle into that, never blow up; Dye Weight at 2 with
   Gravity up should sink the colour in faster, heavier fingers; Heat Spread at 2 with Dye
   Weight should make broader salt fingers; Pushes Dye at 1.2 should clear the colour from
   under the ferrofluid a little more than 1; Drop Height at 2 should throw the splash further;
   Background Loop at 1.4 (two layers) should all but still the plate behind the lead.
2. Glass Smear on the old plate (Thin Gap off): its first steps should now smear a little, where
   anything under 0.2 did nothing and 0.2 jumped straight to a fifth of full; 3 should drag the
   colour hard along the glass.
3. Bad: a dial whose top looks the same as its old top, a look that opens differently than it
   did yesterday, or any plate that blows up at a top.

## 105. The back plate's grain on the lamp (PLAN 38h-4)

**What changed.** With two plates on a lamp look, the back plate's pools now carry the
pigment's grain the way the front's do (more or less dye from place to place), where before
they were nearly flat. The lab shows the back plate's grain at the front's strength in the
log of the light, and no single-pixel flecks at its edges. What it cannot show is how the
back plate's mottle reads at 60 fps: drawn alone it is brighter than the front (38h-12), so
the same grain moves its bright edges more, in patches.

1. Lava Lamp, Two Plates on, Front level at 0 so the back plate shows alone: the pools
   should look like the front plate's grain, a soft mottle of more and less pigment.
2. Poster 1969 and Milk Marble the same way: the pools' edges against the bright glass.
3. Bad: edges that look dithered or "digital", or a mottle that crawls more than the front's.

## 106. OSC out into Resolume (PLAN 13.5-osc)

`npm run oscout` reads the show's OSC out with a decoder of its own and holds the numbers;
only Resolume can say it reads them.

1. Resolume and the Mac app on the same Mac, a Pro licence in. Resolume: Preferences → OSC →
   OSC Input on, port 7000. App: Settings → Sound → **OSC out**; the line says "Sending colour,
   sound and the beat to 127.0.0.1:7000".
2. In Resolume's Edit OSC mode, give a layer's Hue Rotate the address
   `/chromaglass/out/colour/hue` and a Strobe effect's trigger `/chromaglass/out/beat`. With
   music playing, the hue should follow the plate's dye and the strobe land with the plate's
   kicks, not a frame behind.
3. Blackout: `/chromaglass/out/master` (on an opacity) goes to 0.
4. Bad: Resolume's OSC monitor shows nothing (a firewall prompt, or the bundle), values stuck,
   the strobe a steady beat late.

## 107. The real 2 mm glass gap (PLAN 38r)

The owner judged the 2 mm films on 2026-10-31 ("That looks fine": the rhythm sheet's dents
and Plate Rock's slide at about half). What only the Mac at 60 fps can say is how the thinner
film feels across the looks: every push fades nine times sooner, and a kick's dent on the
default oil lasts seconds.

1. Any water look (Fillmore, Bubble Melt): a stir, a Blow and a flick still carry the colour
   a hand's width, then stop rather than glide on; nothing looks frozen or treacly.
2. Plate Rock at the default 0.45: the colour slides as in the films. Raise it to 1: the slide
   grows to about the old 6 mm one (PLAN 38r-9, past real above the default), smoothly, with
   no jump where it passes 0.45.
3. The rhythm sheet with music on the default oil: each kick leaves a dent that eases out over
   a beat or two, never a ring frozen on the glass.
4. Clock Glass and a tilted plate: the oil lenses still rise and round up, and a lens against
   the rim stays inside it (18g-7).
5. Bad: a look whose motion now reads dead (say which), a dent that never fills, or Plate
   Rock jumping at the default.

## 108. A coloured clear film (Film Dye, PLAN 20b-13)

Settings → Oil & Soap → **Clear Film**, then **Film Dye** and its swatch beside it (also the
phone's Dye sheet, the remote and MIDI). 0 in every look. On Lamp Ground 1 over a lavender
or blue look, Clear Film about 0.35 (tears over the dust in a second or two), Film Dye about
0.5 with the yellow it opens with:

1. The lace is yellow and the holes are the water's colour, clean, not yellow-tinted.
2. Thick veins and the beads the ligaments break into read a deeper, warmer yellow than the
   thin film; with Spectral Optics up a thick film goes orange rather than only darker.
3. Film Dye from 0 up: a faint cream first, the swatch's yellow at the middle, a deep amber
   at the top; nothing jumps.
4. On Lamp Ground 0 the film shows as yellow light over black and the holes as the colour.
5. Bad: the holes tinted, the lace flat (one yellow regardless of thickness), or the plate
   changing when Film Dye is 0.

## 110. A tab made on the laptop is on the phone (PLAN 8-tabs-a)

Signed in to the Pro account on two devices (the laptop and the Mac app, or the phone):

1. On the laptop, press the pencil beside the tabs, rename Setup to the venue's name, move it first, and add a tab
   with a panel or two on it.
2. On the second device, press *Sync now* in Profile & Store (or wait a minute). The chips are the same, in the same
   order, with the same panels. The tab that was up on each device is still the one that was up.
3. On the phone: More › Tabs shows the same list.
4. On the laptop, "Put the shipped tabs back": the other device is back to Perform, Sequence, Setup.
5. Joining: on a device that has never synced and already has a renamed or added tab, sign in to an account whose
   tabs were made on another. Both devices end with both sets of tabs; a tab renamed on both shows twice, one marked
   "(here)", to delete.

Bad: a tab that comes back after being deleted, the other device jumping to another tab while it is in use, or the
plate stuttering when the list lands mid-show.

## 111. The moiré pack's sheets on the wall (PLAN 45a)

`npm run moire` holds the optics (the fringe's frequency, the product of two sheets, no false
moiré, the gap's defocus, the liquid bending the lower sheet, off is off) on the lab plate;
only the wall can say whether the seven looks read as the real transparencies do.

1. Load each look in the look menu's **Moiré pack** group: Moiré Star, Moiré Waves (45a-11),
   Moiré Ripple, Quasicrystal Garden, Colour Press, Song Groove, Zoom Tunnel, with a song playing.
2. Settings → **Moiré Sheets**: turn **Moiré Turn** slowly through 0. The fringes should
   widen to nothing at 0 and sweep faster as it leaves; **Flip** on two Spokes should cross
   into diamonds like the shop's video.
3. Pour dye onto Moiré Ripple: each pool should drag the fringes round its edge, more with a
   larger **Moiré Gap**, and the fine lines should go soft past about 10 mm while the
   fringes stay.
4. Bad: the screen's own shimmer (a grain that crawls when nothing moves), fringes that do
   not move with the oil, a look too dark to play on, the closeup showing no sheets (known,
   45a-5).

## 112. Saffron Lace beside the owner's lace still (PLAN 28l)

The look menu (or the phone's Looks sheet) → **Saffron Lace**. Beside the still the owner
sent on 2026-11-07 (yellow lace, lavender, cobalt, coral):

1. Within a few seconds the yellow film tears into lace by itself, and keeps breaking: veins
   bead into rows of drops (the spatter).
2. The lace reads yellow, not amber or brown, over the white and over the lavender wash.
3. The holes show the pools' colours: lilac on the right, cobalt and icy blue on the left,
   coral low in the middle.
4. A kick opens the lace a little (the press); the cobalt pool's soap opens fresh holes on
   the bass; the coral pool's oil thickens the film where it lands.
5. Bad: a flat yellow sheet that never tears, lace that is all rings (28l-3), or the pools
   so deep under the film that they read navy, red or brown.

## 113. Sign in with Apple (PLAN 23.15)

On the live site, signed out, in a private window:

1. Play free. Three buttons: Continue with Google, Continue with Apple, Continue with email.
2. Continue with Apple: Apple's sheet opens, asks for your name and email (try *Hide My Email* once), and the
   plate starts. Profile & Store says "Signs in with Apple", and with the hidden address it adds the note that a
   licence bought under your own email shows up when you sign in with that email.
3. Sign out, then Continue with Apple again: straight in, no second account in Firebase's Users list.
4. An address that already has a Google account, shared with your Apple ID: Apple says the email already has an
   account; sign in with Google and Firebase's Users list shows that one account with both Google and Apple.
5. The Mac app signed out: Continue with Apple in your browser opens the browser's sign-in, and the app opens the
   show by itself once you finish there.
6. A phone: the same three buttons fit, and Apple's sheet comes back to the show.

Bad: a second account for the same person, an error saying the provider is not enabled, or the Mac app's window
stuck on "Finish in your browser" after the browser signed in.

## 114. Song titles painted as ink, then swept away (PLAN 37x-10)

*Cancelled 2026-11-12: the owner shelved the poured-ink titles (PLAN 37x-10m), so there is nothing here to judge; the steps below are kept as the record.*

The lab measures a still plate; how a look's own flow treats a title is taste, and only the
Mac's film shows the letters at the solver's full grid.

1. Settings → **Logo & Titles** → **Song titles as ink** on. Play a song the ear names (or
   pour words from the phone remote's **Pour words**), on two or three looks: a calm one
   (Classic), a busy one, and a dark one.
2. The title should land as crisp ink in the look's first colour, readable for about three
   seconds at the default **Title Sweep**, then drift and break up into the show's own
   colour by about ten. **Title Sweep** at the top: gone in a second or two. Near the bottom:
   it drifts, readable, for many seconds.
3. **Title Size** small to the plate's width, a long title shrinking to fit; **Title Height**
   moves it up and down; the phone's **Title** switch turns it on and off.
4. Bad: soft or blocky letters (poured at the wrong grid), a title that fades rather than
   moves, a wash that shakes the whole plate, a busy look that tears the title apart before
   it can be read.
5. Since 37x-10g the ink is made up thick, on a clear pad under the letters, and the wash
   rinses it with clear liquid. On a busy look (the private rehearsal's album looks) the
   title should now sit, sliding and turning slowly, for two or three seconds while the
   colour moves round it, then burst into branching fingers where the rinse goes in and
   mix into the show. Bad: a visible box or rim round the title (the pad is meant to be
   clear), a title that never leaves, a rinse that pushes the whole plate's colour out over
   the rim.

## 115. Heat from the lamp, and blocking the fan's air by hand (PLAN 36e-2)

`npm run boilgpu` (54/54 on Metal) holds the GPU dish solver to the CPU reference (`npm run boil`,
38/38), and `npm run plateboil` (8/8 on `zero`, 6/6 on `boil`) holds the live plate's boil at
1/60 s steps; only the Mac and phone at 60 fps show how the **Heat** dial and a held finger feel
on a live look.

1. Settings → Lamp & Light → **Heat** (also Perform desk, MIDI, the remote and the phone's Looks
   sheet). Default is 0, so every look opens as before.
2. On a look with dye over the lamp (Fillmore East, 1969 or Lava Lamp), raise **Heat** to 0.7:
   where the lamp's hot spot and dark dye sit, the dish warms; with Gravity up (a tilted plate),
   warm plumes rise by Kell buoyancy without hitting the old 50-unit ceiling.
3. Press and hold a finger or pointer still on the dish over the warm spot (on the desk pad, iPad
   or phone): blocking the cooling air drops $h$ from $50$ to $10\,\text{W/(m}^2\text{K)}$ under
   the hand, nucleating a vapour pocket that pushes the surrounding liquid out and shades as an
   air pocket; lift the hand and the fan's air condenses the vapour back down.
4. Bad: any look changing with **Heat** at 0, Evolve turning **Heat** on by itself, or vapour
   failing to condense after the hand lifts or **Heat** returns to 0.

## 116. Listen in the Songs panel (PLAN 28h-8)

`npm run listen` holds the design (cues firing on each chorus through the real scheduler,
stages where the sequencer lays them, louder sections fuller against the song's own range)
and the flow on a known song; only a record playing in the room can say whether it names
the song and whether the show it designs plays well.

1. Sequence tab, Songs panel: with the Mac's speakers playing a record and nothing chosen as
   the source, press **Listen**. The microphone comes on and, within a few tries, the song
   is added and opened with its title, artist and length.
2. Let the song play to its end (or the next song). The line should say what was designed;
   the song's actions list the title, a burst on every chorus, new dyes for the bridge and
   the last chorus, and the drain; Stage sequences lists "<title> (Listen)".
3. Play the song again: the stages should open up on each chorus and settle in the verses,
   the bridge go in close and come back out, the cues land on their sections.
4. Press **Listen** again on a song a minute in (a song not heard before): on its second
   play the stages should still change on the song's sections, an *Unheard* stage covering
   the start it missed (28h-9 moved the map to the song's own seconds).
5. Bad: a burst a few seconds before its chorus on every play (the map's offset, 28h-9, on
   a song first heard after this fix), a look change when the song is added, the plate left
   in close after the bridge.

## 117. Song titles poured as ink from the phone (PLAN 37x-10c)

*Cancelled 2026-11-12: the owner shelved the poured-ink titles (PLAN 37x-10m), so there is nothing here to judge; the steps below are kept as the record.*

`npm run assistant` and `npm run remotemix` hold the message: what the phone's box and the
assistant send, what the guard lets through, and how the rows are laid out. Only the wall
can say whether the words read when they land and how a look's own flow carries them off.

1. Open the show on the Mac with the phone remote linked, and play a song from a file.
2. On the phone, Controls → **Pour words**: type `Song name - Artist` and press **Pour**.
   The name should land in capitals across the middle of the plate with the artist under
   it, dark on a bright plate and the look's brightest dye on a dark one.
3. Watch it on three looks: a still one (Classic), a busy one, and the look the live set
   uses. The words should read for a few seconds, then smear and drift into the colour.
4. Bad: letters too small to read from across a room, words that never break up on a still
   look (37x-10d's wash is the fix, not a fade), a pour that clears or dims the plate around
   the words, a second pour inside 1.5 s landing on top of the first.

## 118. The closeup camera answers your hand (PLAN 27d)

Zoom in past 2x on Classic with the camera on Hold and pan with the arrow keys: a tap moves a
quarter of the frame, Shift a whole frame, a held key a slow drift; it should feel like a heavy
rig on a slider, never a lurch. Then move Chase Speed from 0 to 3 while pressing an arrow or
Alt-clicking elsewhere on the plate: at 0 the frame should glide across in about three seconds,
at 0.4 (the default) as it always did, at 3 snap there. Music Sync is greyed in Hold and Follow
until Frame Sway is up; nothing the sound does should move the frame meanwhile.

## 119. The logo melts at the start of a film or a stream (PLAN 37x-11)

Turn on Settings → Logo & Titles → **Melt the logo at the start**, then press Record (or
**Test** in the Live Show panel) on three looks: a still one (Classic), a busy one, and the
live set's look. The ChromaGlass wordmark should land big across the middle in teal, read
for two or three seconds, then run and finger apart and melt into the colour within about
six seconds, leaving its teal in the show. Bad: a logo too faint to read on a bright or a
dark look, one that smears before it can be read, one that never melts on a still look, a
square or a halo around it, the plate around it clearing or dimming.

## 120. Song titles as a 1980s corner caption (PLAN 37x-10j)

1. Settings → **Logo & Titles** → **Song titles** on (the caption is the only kind of
   title since 37x-10m). Play a song the ear names, or have the assistant call `song_title`, on a dark
   look and a bright one, and once with the Live Show on air.
2. The card should come up in the bottom-left corner in about a fifth of a second: the
   artist, the song in quotation marks, the album, the label, white with a dark drop shadow,
   one size, left-aligned; it should sit still for seven seconds and fade out in under half
   a second. The stream (and its portrait encode) should carry the same card in its own
   bottom-left corner.
3. Bad: letters lost on a bright plate, a card cut off at the edge on the portrait stream, a
   card over the desk's controls, a second card stacked on the first.

## 121. MIDI notes as voices: a sequencer playing a chord (PLAN 24.3)

`npm run soundowed` (`voices`) holds the placement on Melody Walk's line, the velocity sizing,
the attack/release envelope, the four-voice cap, the `notes` patch-bay source and the channel
learn; only a real sequencer on the Mac can show how a played chord lands and pours at 60 fps.

1. Connect a MIDI keyboard or hardware/iPad sequencer. Open the MIDI panel (or Settings →
   MIDI & Controllers → **Learn channel as notes**), press any note on the sequencer's channel:
   the channel appears under **Notes as voices** with Tool (`Drop` / `Streak`), Liquid,
   Attack, Release and Cap (4).
2. Play a low-to-high scale of short notes: each note-on lets go of one real pipette drop
   across the plate from left to right along the look's Melody Walk line, softer notes smaller
   and harder notes fuller.
3. Play and hold a three-note chord, then add a fourth and a fifth held note: the chord lands
   as three separate drops at once, ordered across the plate by pitch, pouring while held; the
   fifth held note releases the oldest of the first four so the plate does not flood.
4. Raise Attack to 0.3 s and Release to 0.5 s: a held note swells in and trails off after
   release. In the Patch Bay, add a cord with Source **Notes** (`Velocity`, `Pitch` or `Held`)
   and check the target follows the played notes.
5. Bad: a note firing a button instead of laying a drop, chord notes landing on top of each
   other instead of spread by pitch, a stuck voice after note-off, or any look opening with a
   voices binding before one is learned.

## 122. Chemical Clock without the kick's dye clusters (PLAN 25i-10)

The kick's droplets, the music's streams and the automation's drops no longer pour dye in an
area whose liquid is a reagent: Chemical Clock's three activator places and Red Cabbage's acid
and base wells. Each still lands its drop of the reagent, so the gel still fires a ring on each
kick and the wells still turn.

1. Chemical Clock with a song for five minutes: no dark green or teal clusters building up in
   the upper left, upper right or bottom places (the clusters on the 2026-11-10 rehearsal
   stream); a blue ring still runs out from each kick's place.
2. Red Cabbage: the pink and green in its wells are the indicator's, and fade back to violet
   where the fronts meet, with no painted pink or green spots on the kicks.
3. Bad: Chemical Clock going flat or pale over a long set (its seed's pools now only fade,
   25i-11), or no ring on the kicks.

## 123. Lava Lamp's wax as blobs in a clear liquid (PLAN 27f-9c)

The wax is a liquid of its own now (the oil, heavy cold, swelling lighter with the lamp's heat), not a heavy
dye. Filmed on the owner's Mac before and after.

1. Lava Lamp for a minute: separate crimson bodies of wax in a clear, lamp-lit liquid, never a
   red wash over the whole plate (the 2026-11-11 film of the sealed plate).
2. The wax sinks to the lamp and is held up off the floor by it, in bodies that move.
3. Known short of a real lamp (27f-9e): the wax settles as a low sheet over the lamp instead of
   rising to the top and coming down, and some of its colour leaks into the liquid as a
   pale pink, in the lab a quarter of it in the first seconds (27f-9f). Bad beyond that: the wax gone to a haze, blobs stuck to the
   rim, or a plate that does not move.
4. Settings → Oil & Soap → Oil Weight on Oil & Water with Gravity up: left, the oil floats up the
   standing plate; right, it sinks.

## 124. Lava Lamp's wax goes round (PLAN 27f-9e)

The heat now leaves the wax through the cool upper glass, at the gap's own conduction rate in
real seconds (about 3 s for the liquid, 6 s for the wax), so a risen body cools and comes down.

1. Lava Lamp for two minutes: wax rises off the lamp in bodies, slows and turns in the upper
   half, and comes back down to the floor, then rises again; in the lab about 16 s round on
   the look's own clock. Good: it never stays all at the top (it did before, 0.73 of the
   height for good) and never lies still on the floor.
2. The colour stays in the bodies through the fall (what is left of 27f-9f).
3. Bad: the wax hanging in the middle in a line where the cool glass starts (half the
   height), a pool on the floor that turns over in itself and never lets a blob go, or a
   cycle so quick it looks like boiling.

## 125. The Android TV app finds the Mac and pairs by four digits (PLAN 12-tv-2)

The check (`npm run tvpair`) asks the advert and pairs on Linux; a real Google TV, the Mac's
own mDNSResponder beside the advert, and the WebView's video decode are only seen here.

1. Download `chromaglass-tv-debug` from the newest green run of the **Android TV app**
   workflow (Actions), unzip it, and side-load `app-debug.apk` on a Google TV or Android TV
   box (Settings → Developer options → USB or network debugging, then
   `adb connect <tv-ip>` and `adb install app-debug.apk`).
2. Open the Mac app with a show running, on the same Wi-Fi. Start **ChromaGlass** on the TV.
   It should find the Mac within a few seconds and show four large digits.
3. On the Mac, a card *A TV wants to join* shows the same four digits: press **Allow**. The
   TV should go live with the plate within a few seconds.
4. Quit the TV app and open it again: it should go straight to the plate, asking nothing.
   Quit the Mac app: the TV's list should drop the Mac at once (the goodbye), and find it
   again when the Mac app reopens.
5. **Cast → TV at home → Forget the paired TV**: the TV should show four new digits.
6. Bad: the list stays empty with the Mac app open (the advert not heard: try
   `node server/bonjour.js` on another computer on the Wi-Fi), digits that never reach the
   Mac, a black picture after Allow, or a picture that stutters where the browser's `/tv`
   on the same TV did not.

## 126. The TV's remote picks the look (PLAN 12-tv-remote)

The check (`npm run tvremote`) presses the keys on the built `/tv` page as the app hands
them over and watches the presets a stand-in laptop is handed; a real remote through the
Android TV WebView, and the look changing on the Mac, are only seen here.

1. With the TV app paired and live (§125), press **right** on the remote: the Mac should play
   the next preset in its list, and the TV's top line say *Next: …* then *Now playing: …*.
   **Left** goes back one.
2. Hold **right** for two seconds: one look on, not ten.
3. Press **OK**: a random look, never the one already playing.
4. Press **up** (or **Menu**, if the remote has one): the list of looks opens on the right,
   the playing one marked. Move with up and down, press OK: that look plays and the list
   shuts. Open it again and press **Back**: the list shuts and the TV stays on the show
   (a second Back leaves for the list of Macs, as before).
5. Good: each press changes the Mac within a second. Bad: a key that does nothing, Back
   leaving the show while the list is open, or the D-pad moving a focus ring on the page.

## 127. Soap Film is a real film (PLAN 32d)

The check (`npm run soapplate`) proves the plate draws the film's own colours from its
thickness, that the plate's flow moves it, and that a drained film is drawn again, on the
lab's software WebGPU. How it looks moving at sixty frames, and with the band playing, is only
seen here.

1. Open **Soap Film**. Good: one sheet of interference colour over the whole view, thin
   (gold, blue, magenta) at the top and paler, higher orders lower down, mottled into patches
   that rise and sink. Bad: black, one hue, a flat rainbow by height, or the colours upside
   down (pale at the top).
2. Let it play two or three minutes: the top should thin through gold and blue toward black,
   the black creeping down; then a fresh film is drawn from the top down in about two seconds.
3. With music, the kicks open soap on the plate and its flow should swirl the film into combed
   streaks. Bad: the film never moves, or moves as a whole.
4. Settings → Camera → **Film Angle**: leaning it should move every band toward the thin end
   (as if the film were thicker). **Drain Rate** at 4: everything above happens four times as fast.
5. On another look, Soap Film at 0: the look exactly as before.


## 128. Foam Cells: a packed foam at 120° (PLAN 47z-5)

The check (`npm run foam`) proves, on the lab's software WebGPU at the app's 384², that the
cells hold and that their junctions turn from the lay's random angles toward Plateau's 120°.
How it looks at sixty frames, and with a band, is only seen here.

1. Open **Foam Cells** on the lamp. Good: the dish filled with pale cells (icy blue, amber,
   lavender) pressed into polygons, thin rust lines between them that meet in threes, a small
   rust triangle at each meeting. Bad: round drops in rust water (a wet crowd), drops merging
   in the first seconds, or square, grid-shaped cells.
2. Watch the first five seconds: corners that start crooked should even out toward three equal
   angles and the films straighten. The foam then stands almost still.
3. With music, a hard kick should pop a film here and there, two cells becoming one with a
   rust tail drawn back into the borders; the foam grows coarser over a few minutes. Bad:
   every film popping at once, or none ever.
4. Beside the macro film it was built from (`npm run watch -- --refs`,
   `cosmo-packed-foam-cells`): the cells are bigger than the film's (PLAN 47z-8 says why).

## 129. Glitter, the lens and a side lamp (PLAN 47e, 47d-1, 47b-1)

The check (`npm run glint`) proves the laws, that off is off to the byte, that the side lamp
lights the dye from its side and leaves black black, that glitter darkens a lamp ground in
proportion, and that the lens spreads specks into discs wide open and draws six-pointed stars
stopped down, on the lab's software WebGPU at one frame. How it moves at sixty frames is
only seen here.

1. Open a blue-glowing look on black. Settings → Lamp & Light → **Side Light** to 0.6. Good:
   the dye's near side takes on an amber sheen, the slopes of fronts and blobs facing the lamp
   catch it, the ground stays black. Bad: the whole frame tinted, a hard line across the plate,
   or the far side as bright as the near.
2. **Side Angle** round the dial: the lit side should walk round the plate. **Side Colour** to
   magenta: the sheen follows.
3. Settings → Camera → **Glitter** to 0.5, then zoom into the closeup with Light Play up. Good:
   pin-point glints scattered through the liquid that drift with the dye (not across it),
   flashing on and off as the flakes turn, thickest where the flow shears. Bad: glints sliding
   over still dye, all flashing at once, or a frozen field.
4. **Lens Stop** to 1.4: out-of-focus specks swell into soft round discs; move **Projector
   Focus** and different specks come sharp. Lens Stop to 16: the discs shrink to small hexagons
   and the brightest glints grow six-pointed stars. Bad: square or cross-shaped stars, or stars
   on every speck alike.
5. Lamp Ground 1 with Glitter up: the flakes read as fine dark specks on the lamp.
6. Glitter and Side Light at 0 on any look: the look exactly as before.

## 130. The closeup with nothing drawn over it (PLAN 38u-1, 38u-2, 38u-3)

**Judged 2026-11-13.** The owner watched the before and after films from their Mac (Macro Bead, Cell Bloom, Classic at 5x) the same day: "looks good". Seen in both films and older than this change: the beads' scalloped rims (38h-17) and grid steps where dye is freshly poured at 5x (the fine detail's, section 47).

The check (`npm run stillcloseup`) proves a still plate draws a still closeup, that no shadow
falls to one side of a pool and that Depth / Focus only defocuses, in the lab at one frame.
Whether the closeup still reads as deep and wet without the drawn shadow is only seen here.

1. Macro Bead, Cell Bloom and any look with Close-up on, at 4x to 6x. Good: pool and drop
   edges are smooth curves that hold still when the liquid does; the clear ground is an even
   light with no paper grain; depth reads from the soft surround and the relief's light and
   dark along slopes. Bad: the closeup reads flat, like a sticker, with nothing to say which
   liquid is over which.
2. Before 38h-17 merges, the oil beads' own outline is still scalloped (their mask's grid);
   that is its PR's, not this one's.
3. A bubble in the closeup at Iridescence 1, the plate left alone: its colours hold. Stir
   beside it: they shift as it moves.

## 131. The music stirs the liquid through a cord (PLAN 38u-4, 38u-5)

The solver no longer reads the sound: each look carries a patch from the sound's Mid onto
Turbulence instead, set so its stir with music is about what it was. The numbers hold each
look within a quarter (`npm run musicstir`); what they cannot hold is the picture, because
the old eddies were one scale and only under the dye, and Turbulence is three scales over the
whole dish. Judge from the before and after films (same look, same song, same seconds):

1. Does each look still move with the music about as much as before? Good: the same amount
   of churn in the loud passages, calm in the quiet ones. Bad: plainly calmer, or the whole
   dish swimming where before only the colour stirred.
2. Settings → Patches: the patch "Sound · Mid → Turbulence" is there on every built-in look.
   Pull it (or Music Stir to 0 on the phone) with music playing: the stir should fall to the
   look's own Turbulence and stop following the band.
3. Looks that set Vibration high (Acid Trip, Cyberpunk, Boiling Point): the shimmer no longer
   swells with loudness; it sits where an ordinary level used to hold it. Say if it reads as
   too much in the quiet parts.

## 132. No black lines where two colours meet (PLAN 18e-5)

The check (`npm run holeline`) proves that Boundary Contrast moves no pixel in focus and that a
seam between two dyes is no darker than the darker dye beside it, on the lab's software WebGPU
at one frame. Whether the looks read better without the line is only seen here.

1. **Comet River**, a minute in: colours meet and blend where they overlap (orange over violet
   a dark red, cyan over yellow a green) with no black band between them. Bad: a hard dark
   line along a boundary, or the colours duller than before.
2. Any look with two layers (Comet River is one): the back plate's rims are still a little
   brighter than its dye, as before.
3. **Macro Zoom** to 4x on Comet River: judged in §142 (PLAN 18e-7 took the band up close).
4. **Splodascope** (oil drops): each drop keeps a rim (Edge Relief's), thinner than before.
   Bad: drops that melt into the water with no edge at all (PLAN 47z-4).
5. Boundary Glow from 0 to 1 at the Focus's middle, plate-wide: nothing moves. Off its middle: the fringes
   at the dye's edges strengthen.

## 133. A clip to post: Record's 9:16 frame (PLAN 34f)

What changed: the Record panel (the sliders button beside Record) has a **Frame**, *As the plate is* or
*Portrait 9:16*; on the phone it is More › Record › Clip frame. Portrait makes the one Record button write a
tall MP4 with sound, with the plate drawn tall while it records. A phone opens on Portrait, a desk on the plate.

1. On the Mac app or the site at a laptop's size, pick Portrait 9:16, press R, drop and stir for ten seconds, press R.
   While it records the plate on your screen becomes a tall strip with bars either side (the plate drawn tall, not the
   landscape picture); the moment you stop it should widen back with no hitch you would notice mid-set.
2. Open the file: it should be 9:16 with the music in it. Compare an edge of the plate with the screen: a drop near the left
   edge of your window should be in the clip, because the plate was laid out tall, not cut down.
3. Post it: send it to your phone and put it on Instagram and TikTok as a Reel and a post. Bad: either app refusing the file
   (say which), the sound missing, or the picture stuttering.
4. On the free site (signed out of a licence): the clip stops at 15 seconds and the word ChromaGlass sits centred a fifth of the
   way up from the bottom. Is it clear of Reels' caption and TikTok's account name when you look at it in the app?
5. With a projector attached (Cast › Second display), record a Portrait clip: the wall must not change shape. The clip is the
   middle 9:16 of the wall (a third of its width, PLAN 34f-2). Bad: the wall flickering or reshaping.
6. On the phone, Play's Share clip: the clip should open the phone's share sheet. Check More › Record › Clip frame reads
   Portrait 9:16 and the clip is the middle of the screen, 9:16.
7. Decide: is losing the plate's size on your own screen for the length of a clip acceptable on a laptop mid-set, or should it
   record the slice and keep the screen as it is (cheaper, but a crop, 34f-2)?

## 134. A faster start, and a loading line until the plate shows (PLAN 14v-12)

The show now compiles a display for the look it opens on, without every other look's
effects, and builds the whole one just after the plate appears. On software WebGPU (all
CPU, as on a phone) the first frame came about a fifth to a third sooner; nothing about any
look's picture changed (`npm run leandisplay`: every look the same bytes). Under the mark,
while nothing is drawn yet, a line now says what the wait is: "Loading", "Starting the
graphics", "Compiling shaders 23 of 67", "Pouring the first frame", each with the seconds
since the page opened, over a thin bar.

1. On the phone, open chromaglass.art fresh (after a deploy, so the shaders are cold) and
   again a second time. Write down the seconds the line shows at each stage and when the
   plate appears, both times. This is the reading PLAN 14v-13 waits on.
2. Does the line read clearly on the phone, under the mark and above the dock? Good: legible
   at arm's length, steady (not blinking). Bad: too faint, too small, or under the dock.
3. The count sometimes pauses for a second or two and then jumps: that is a render pipeline
   compiling, when changing the words would stall the page's frames. Say if it looks stuck.
4. Within the first seconds after the plate appears, change to a look with something
   different (Ben-Day dots, Lacing, Lumia): the effect may come in a second or two late,
   never a frozen plate. Say if anything looks wrong in those seconds.

## 135. Your own video: played, poured, read and framed (PLAN 14ag)

Load a video of your own in the Video panel (on the Perform tab's deck, or Settings → Video):
Video file. Its row shows Play and Pour.

1. **Pour** while it plays: both lit, the picture through the dye and poured into it at once.
2. **Video Zoom** at 0.5 with a 16:9 clip: the whole frame, smaller, with no picture round it
   and no smeared edge. At 2, pushed in. **Across** and **Up** slide it; **Fit** puts it back.
   Try a portrait phone clip and a 4:3 reel: can you frame each where it reads?
3. **Film Drive** at about 0.5 with the film off and only the pour running: does the poured
   footage stir the dish it pours into?
4. Bad: Play or Pour that does not start, a zoomed-out frame with a stretched border, a drive
   that does nothing with only the pour on.

## 136. A network display over https (PLAN 14m-https)

Start the show on the Mac (`npm run remote` or the Mac app) and open the network display address
it prints, `https://<laptop-ip>:3443/?cast=true&key=…`, on a second computer, a tablet or a
TV's browser on the same Wi-Fi. The browser should warn once that the connection is not
private; choose Advanced, then Proceed (Safari: Show Details, then visit this website). The
plate should then come up and follow the laptop, as a projector on HDMI does. Say which
browsers took it, and whether the warning came back on a later visit (it should not on the same
device, unless the laptop's Wi-Fi address changed).

## 137. A palette from any picture or video (PLAN 43d)

"Palette from a picture or video" (the Dyes panel, under Palette; the phone's Dye sheet)
takes a file's four main colours as the dyes, shown as "From picture" in the palette list
and locked like any palette. Only the dye colours change: the look's liquids, motion and
settings are the look's. A video's colours are taken from eight frames across it.

1. With Classic up, press it and pick an album cover with two or three strong colours. Do
   the four swatches on the button read as the cover's colours? Good: a person who knows
   the cover would name them. Bad: a colour the cover does not have, or the cover's main
   colour missing.
2. Watch the plate for a minute on a lamp look (Liquid Light Lab or Overhead) and a dark
   one (Classic): does every dye show on both? Bad: a dye that vanishes into the ground.
3. A cover that is mostly black or white with one colour (a black sleeve, a pink title):
   the palette should be that colour in strengths, not grey. Say if it looks dull.
4. A video of a few seconds with changing scenes: are colours from its later scenes in
   the palette, not only the first shot's?
5. Reload the page: "From picture" is still the palette, in the same four colours.

## 138. Polarised light (PLAN 31p-1)

**Judged 2026-11-14.** The owner watched the Mac films (lamp and dye looks, before and after) and approved the look.

The check (`npm run polar`) proves the laws against Jones matrices and the spectrum, that off
is off to the byte, that a still plate between crossed sheets is black and a stirred one
lights in colour, and that the quarter-wave plates take the dark lines out, on the lab's
software WebGPU at one frame. How the bands move with the music at sixty frames is only seen
here.

1. Open any look with Turbulence up (or the music on, which stirs it through its cord).
   Settings → Lamp & Light → **Polarisers** to 1. Good: rainbow bands where the liquid moves,
   broad and smooth like the photograph's dishes, flowing with the liquid and darker where it
   is calm. Bad: a flat tint everywhere, bands that slide over still dye, speckle or noise.
2. **Analyser** from 90 down to 0: the dark field turns white and every band swings to its
   opposite colour. Bad: a jump, or bands that do not change.
3. **Quarter Wave** to 0: dark curving arms appear through the bands; back to 1, they go.
4. **Birefringence** from 0.1 to 1: from greys and straw up through the full rainbow to pale
   pinks and greens. The default 0.3 should feel like the photograph.
5. Polarisers at 0 on any look: the look exactly as before.

## 139. Three physics fixes: Rain Drip needs a tilt, the clear drop's lens, colours push apart (PLAN 38u-7, 38u-12, 38u-14)

Looks change here on purpose. Judge from the film (before and after, same looks).

1. Acid Trip, Neon Coral Reef (Rain Drip 0.4 to 0.6, now on a plate tipped
   about 15 degrees): the streaks run down at a quarter of the old pull. Good: still streaks,
   slower, with the heavy colour sinking in fingers. Bad: nothing runs, or the tilt's buoyancy
   changes the look past what you want (then raise Rain Drip, or set Gravity lower).
2. Classic on a level plate: no downhill streaks at all now (its Rain Drip 0.15 had a trace).
   Velvet Underground on a plate tipped about 3 degrees (its 0.6 streaked its pools, which should
   stay pools): the three pools stay apart and drift slowly, no streaks running out of them.
3. Pour a clear drop (no dye) on bare water, projected: its dark ring is as strong as a dyed
   drop's, thin and clear, not a faint ghost.
4. Two colours side by side with Polarity up: the line between them stays an even edge, no
   patches where they smear into each other.

## 140. Faraday waves: the music shakes the dish (PLAN 48f)

Settings → Tilt & Rock (the phone's Sound sheet): Shaker sits the dish on a speaker at a
frequency, Shake is how hard it shakes in g, and the phone's Music Shake puts the music's
bass on Shake through a cord (on the desk, that cord is laid in Patches: bass onto Shake). Past the water's threshold the surface stands up in a lattice of
standing waves at half the Shaker's frequency, drawn by the lamp's light through it.

1. On Classic, Shaker 40 Hz, Shake 0.05: nothing should show (under the threshold, about
   0.09 g at 40 Hz). Raise Shake slowly to 0.3 and wait two seconds: does a fine lattice
   of light grow over the dye? Bad: a pattern that flashes on at once, or none at all.
2. With the lattice up, sweep Shaker from 20 to 120 Hz: do the cells get finer as it
   rises (about 2 cm across at 20 Hz, 5 mm at 120)? Good: it reads as water, not a
   texture laid over the plate.
3. Shake to 0: does the lattice settle away over a second or two, not vanish?
4. Shake 0, Music Shake 50% on the phone (or the bass cord on Shake in Patches), a song
   with a strong bass: does the lattice grow with the
   bass lines and settle in the quiet bars? Say whether it is too faint or too strong to
   read on the wall; the light is the real lens of the water's surface, and a stronger
   default depth is a dial away.
5. Watch for flicker: the pattern must hold still while it grows and fades, never strobe.
6. The waves move (48f-6, 48f-9). Shaker 20 Hz, Shake 0.4, Rock 0.5: do the crests and
   troughs trade places about once every two seconds, smoothly, with no flicker? Rock 0
   holds them still again.
7. Pour and swirl with the lattice up: does the pattern drift with the liquid's flow? Then
   Shake to the top (2 g at 20 Hz): as it grows, does the lattice break up and move for some
   seconds, then re-form as a new pattern (it settles; a real dish that hard keeps churning,
   48f-12)? Does the break read as the water's, not a glitch?
8. Wave strength (the phone's Sound sheet, Strength on the desk) 1 to 4 to 8, with a bass
   cord on Shake: from what strength does a bass pulse read on the wall? Too harsh at 8?

## 141. The video as the lamp under the dish (PLAN 14ag-3)

The check (`npm run videolamp`) proves the dye filters the video's light by the same share it
takes of a white lamp, that bare water shows the video, and that a glycerine pool's rim moves a
striped picture, on the lab's software WebGPU at one frame. Whether it reads as a lamp under a
dish, and how strong the lenses should be, is only seen here.

1. Load a video, Play it, press **Lamp** on its row. Good: the video is the light; where the dye
   is thick it goes dark and tinted, where the water is clear it shows plainly, and the colours
   mix like gels over a light table. Bad: the video laid on top of the dye, or the plate gone flat
   white with the video faint.
2. An oil look (Splodascope, Oil & Water): the picture under each drop should be bent and
   magnified a little, and slide as the drops move. Say if the bending is too weak to notice or
   too strong (14ag-5 gives it a slider if so).
3. Film Mix from 1 down to 0: the look fades back to its own ground with no jump at 0.
4. Press Lamp again: the video goes back over the plate, as Play showed it before.

## 142. No black lines up close, and the closeup's depth from the liquid (PLAN 18e-7)

Judged 2026-11-15 by the owner on the Mac's frame-locked films of main against the fix: "Looks good"
(Comet River 4x and Classic 6x better than main, Splodascope 4x about the same).

The checks (`npm run holeline` lines 6 to 6b, `npm run camrelief`) prove in the lab that up close
Boundary Contrast moves nothing, a seam between two dyes is no darker than its two dyes, a swell
gathers light and a cluster of bubbles stays clean. How the closeup reads at 60 fps is only seen
here.

1. **Macro Zoom** to 4x on **Comet River**: where two colours meet there is no dark band, up close
   as on the wall (§132). Bad: a darker line along any boundary between two colours.
2. The same closeup: it still has depth. A thick pool's edge into clear water carries a soft
   shadow on one side and a bright edge on the other, as wide as the lens's blur. Bad: the
   closeup flat as a printed photograph, or the relief a hard outline.
3. **Splodascope** or any look with bubbles, up close: no white patch or bright halo round a
   cluster of bubbles. Bad: a bubble's surroundings brighter than the dye away from it.
4. Macro Relief from 0 to 1 up close: the shading deepens and widens a little; the frame's
   brightness stays about the same. Boundary Glow from 0 to 1 up close: nothing moves.

## 143. A clear drop's bright rim falls inside its disc (PLAN 18e-9)

The check (`npm run derive -- --owed=grad`) proves in the lab that `calcOpl`'s optical path
through a clear film is `(n_water + 0.087·film)·h` across gaps and film shares, and that the
path's Laplacian is negative just inside a clear drop's edge and positive just outside. How
a clear film drop looks on a projected plate is judged here.

1. Turn on **Clear Film** (or a look with clear film drops) and turn **Projector Focus** off
   centre (toward 0.8 or 0.2): a clear drop's bright rim (at positive defocus) falls inside
   its disc, like a converging lens of higher index than water, not reversed outside it.
2. With **Lamp** on a video row under the front plate, a clear drop over a patterned video
   refracts the picture consistently with a higher-index lens (`lampDepthAt` uses the same
   gap height).

## 144. A pinch on the cover glass (PLAN 38r-16, G1)

The check (`npm run gap`, lines 15–16 and 19–23) proves the cover ledger's puddle area (`h · wet = plate`), Stefan settle/lift RK4 integration, `pinchHand(scale)`, `playHand` span threshold, and the ctrl-wheel/touch wiring. How the pinch feels on the plate and on a phone at sixty frames is only seen here:

1. **Desk (trackpad pinch over the plate, outside the closeup):** Pinch fingers together over a full film (63 mL). Good: the squeeze should push liquid toward the rim/bead gently at first and firmly by half-span without zooming the browser page, and lifting off (200 ms after the last ctrl-wheel event) lets the glass rest or settle back as weight/suction dictate. Bad: the page zooms, a small pinch jolts the glass violently, or `coverHand` stays stuck after stopping.
2. **Desk (pinch apart past bead + suction):** Pull fingers apart on the trackpad until `coverHand` lifts past weight + `2σ cosθ / h`. Good: once air clears the bead, the gap rises smoothly toward 4 mm as the puddle draws inward (`wet = V / h`), then settles back to `V / A` when let go. Inside **Macro Zoom > 1.05**, trackpad wheel still drives the closeup camera rather than the cover glass.
3. **Phone (Play with Dropper picked):** Put two fingers down on `#liquid-canvas` and move them together (blow), then spread them or squeeze them past `1.2×` / `1/1.2` span (`PINCH_SPAN`). Good: moving together blows; crossing the span switch drops blowing and engages the glass pinch smoothly without dropping dye; lifting all fingers resets `coverHand` to 0 and returns to `'dropper'`. With **Blow** or **Press** picked on the tray, two fingers spreading stay Blow/Press. Bad: dye drops during a pinch, or closeup two-finger zoom fights the cover pinch.
4. **Liquid dial down to 1 mL:** Turn Liquid from 63 mL down to 5 mL or 1 mL. Good: the liquid leaves the rim without snapping the glass instantaneously, then settles toward its floor puddle (`1–8 mL`) or widens back to the rim when Liquid is turned back up.

## 145. The water's glow (PLAN 48c)

The check (`npm run glow`) proves on the lab's software WebGPU that a still plate is dark and
keeps its charge, that a stroke lights its own path and nothing far from it, that a drift
under the threshold lights nothing, that a second stroke within the recharge glows less and a
path stroked five times tires, that a rest gives it back, and that the plate draws it blue.
Whether it looks like a wake at sixty frames is only seen here.

1. Any look (Lamp Ground at 0, as they ship, draws the bare water black), Settings → Camera →
   **Glow** to 1, and work where the dye is thin. Good: nothing until a finger crosses the plate, then a blue line along the finger that
   trails behind it and fades in a breath. Bad: a glow on still water, a flat blue tint,
   blue where nothing moved, or a hard square grid in the light.
2. Stroke the same path three times quickly: each fainter. Wait ten seconds and stroke it
   again: bright as the first.
3. **Glow Shear** to 100: only a quick stroke lights. To 10: a slow drift lights.
4. Turn the music on with a stirring cord in Patches: the hits light wakes, the quiet
   lets them come back.
5. Glow at 0 on any look: the look exactly as before.
6. **Night Sea** (PLAN 48c-5, 48c-6) with a song that has a real bass line: still and dark
   while the bass is quiet; on a strong bass note a lattice of waves about 14 mm across
   stands up within a second and glows blue in its own pattern (brightest under the crests
   and troughs, the strain's), then fades as the note dies; each kick flashes a ring round
   the pressed glass. A long held bass dims (the sea tires) and the first notes after a quiet
   passage are the brightest. Bad: a glow with the bass quiet, a flat blue wash with no
   lattice in it, a lattice that never goes dark between notes, or the whole plate pulsing
   with the level as a shader would.
7. **Night Sea's plankton and its water** (PLAN 48c-1, 48c-2, 48c-3, 48c-8). Night Sea now
   starts at seawater's viscosity (Thickness 0, it was 0.45, a light mineral oil), so a push
   dies in a few hundredths of a second, not a tenth: judge whether the sea still moves the
   way the look should. The glow should come in patches (five or six blooms), not one even
   sheet; a Water drop beside a patch thins it; a stroke through a drop of Syrup lights
   brighter than the same stroke through the water; a coloured dye over a lit wake dims and
   tints it; a long bass note on Music Shake gathers the bloom into the lattice's nodes over
   some seconds. Bad: the whole plate lit evenly, glow under thick dye as bright as in clear
   water, or Night Sea's flow gone flat and twitchy at the new viscosity.

## 146. Dish Stress: the moulded dish between the sheets (PLAN 31p-3)

The check (`npm run polar`) proves the two-retarder law against Jones matrices, that each
ring of a still dish is the law's colour at its radius, the dark cross between plane sheets,
and that crossed plus parallel still add up with the dish in, on the lab's software WebGPU.
How the rings read with a moving liquid at sixty frames is only seen here.

1. Any look on a lamp ground, Settings → Lamp & Light → **Polarisers** 1, then **Dish
   Stress** up from 0. Good: coloured rings round the plate's middle, tight near the middle
   and broad toward the rim, a thin pale rim at the dish's wall, like the photograph's dishes.
   Bad: a flat tint, rings that slide with the liquid, a hard edge at the gate.
2. **Quarter Wave** to 0: a dark four-armed cross along the screen's axes, the rings lit on
   the diagonals (the photograph's pinwheel); back to 1, the cross goes and the rings stay.
3. Stir the liquid (Turbulence or the music): the rings wobble and change colour where the
   liquid flows, and stay put where it is calm. Bad: rings that do not react, or that move
   with still liquid.
4. **Analyser** 90 to 0: every ring swings to its opposite colour on a white field.
5. Dish Stress at 0: the look exactly as before.

## 147. The video coming in: the camera's row, the LED ring, the camera poured (PLAN 14ag-9)

Asked 2026-11-27. Not filmed (the owner, 2026-11-26: "Don't film anything - just push things").
1. On the desk, click the **Video** dot in the header. Good: the Video panel opens beside the
   plate (not the Settings sheet), its source row on top.
2. **Camera**. Good: right under the sources, a row with a small live picture of what the camera
   sees, the camera's name, and "over the plate"; Plate lit. Bad: a file's name there, or no picture.
3. **Lamp**, then **LED ring**. Good: Lamp puts the camera under the dish, filtered by the dye;
   LED ring turns it round the plate's centre like the LED platform, at LED Rotation Speed
   (Lamp & Light). Bad: the picture both over and under the glass, or a ring that does not turn.
4. **Pour**. Good: the camera's picture laid into the dish as dye, its motion stirring the liquid,
   the camera still on the plate; Stop ends only the pour; Off ends both.
5. The same on the phone's Dye sheet under "Video in": buttons a thumb's height.


## 148. The APC40's pads play the liquid (PLAN 30c)

Asked 2026-11-27. Not filmed (the owner, 2026-11-26: "Don't film anything - just push things").
1. Settings → Feed → Controller, **Set up the APC40 mkII** (again, to take the new strips).
   Good: the grid lights as rows of colours, the bottom row dim white (Press); **Grid layout**
   shows Tools × Colours lit.
2. Hold a pad on the top row (Drip). Good: a drop on the hit, more while held, none after you let
   go, landing in the pad's column of the picture. Hold a Pour or Spray pad: it pours until let go.
   Hold Press: the glass stays pressed until let go. Tap Splatter and hold another: the held one
   flicks again, smaller each time.
3. Track Select 4 (Syrup), hold the same Drip pad. Good: far slower drops; Pour slower too.
4. Turn the top-left device knob (Drip's size). Good: bigger drops at the right, smaller at the left.
5. **Bank ▶** over the device knobs. Good: the grid relights as Liquids × Colours, then Liquids ×
   Tools, then the looks, then round; the faders keep their jobs. Bad: Bank ◀ ▶ do nothing (PLAN
   30c-3: they may send on another channel; Learn shows what they send).
6. The faders and the knob over each: Dye Budget/Saturation, Speed/Turbulence, Sound
   Drive/Beat Squeeze, Plate Rock/Slosh, Bubbles/Bubble Melt, Oil Beads/Bead Drops,
   Iridescence/Edge Relief, Evolve Speed/Hue Journey. The crossfader tips the plate side to side.
7. On the phone: Motion → Pads. Good: the same grid, held pads keep going.

## 149. Dyes mix as real dyes do, and Hold Apart (PLAN 18d-6)

Asked 2026-11-27. Not filmed (the owner, 2026-11-26: "Don't film anything - just push things").
1. Open **Macro Bead**, **Roy, 1963**, **Poster, 1969**, **Milk Marbling** and **Lens Pools**, the
   five looks that had Polarity highest, and your own **Soapy Mess**, saved with it at 0.83. Good: each still reads as itself, and where two colours
   meet they blend across the edge as two inks in water do. Bad: a look that has gone to one
   muddy colour within a minute where it used to keep its colours for the whole song.
2. On any look with a few colours, Settings → Chemistry → Oil & Soap → **Hold Apart** to 1.
   Good: over ten or twenty seconds long streaks draw back, small pools round up and the
   colours keep to bodies, like oil paint in water; a long straight edge between two colours
   stays put. Bad: speckle, a comb along the edges, or colour pushed off into the clear water.
3. Back to 0. Good: the colours go back to running into each other.
4. The same slider on the phone, in Settings under Oil & Soap, where Polarity was.
To put it back: a look that should keep its colours apart gets `holdApart` in `src/presets.ts`
(0.3 to 1); the old push itself is not coming back, it was not a tension (`npm run forces` 6).

## 150. The ouzo's cloud (PLAN 48s)

The Ouzo bottle is anise oil in alcohol, clear in the bottle; where water mixes into it the
oil comes out as a white cloud. Measured in the lab (the cloud sits only where the mix
crosses the solubility curve, the oil is conserved); how it looks in a show is the owner's.

1. Any look with colour on the plate, on a black ground. Pick **Ouzo** on the shelf and hold
   the Dropper in one place. Good: the first second is milky (the drops are mostly water),
   then the middle clears as the bottle's own liquid fills it and an opal white ring stands
   where it meets the plate's water, soft-edged, moving out with the pour. Bad: a white disc
   with no clear middle, a ring that flickers or is stepped along the grid, white where
   nothing was poured.
2. Pour **Water** into the middle of the clear pool. Good: a second white front where the
   water meets the ouzo, moving out. Stir with the Finger: the white follows the folds.
3. Pour **Alcohol** on part of the ring. Good: the white there fades to clear and stays
   clear while the alcohol is there. Bad: no change, or the whole ring going at once.
4. On a lamp ground the cloud is a warm grey shadow, as milk's is, not white.
5. A plate that never sees the bottle looks exactly as before.
6. The look **Louche** (the bottle's own, added because `npm run plate` holds that every
   bottle with physics is poured by some look). Retuned so the cloud leads (PLAN 48s-6):
   then the middle between that and the first version (48s-7): four drops of colour over
   about a quarter of the dish, half the drops Ouzo and a third Alcohol, Evolve 0.24, the
   bottle at 1% oil so the white is thin. Good: a dark dish with blue, teal and purple over
   about a quarter of it; within the first ten seconds a bloom, then one every ten seconds
   or so across the dish, with a quiet spell between them, a thin opal white the dye shows through where they overlap, drifting and folding
   with the flow; some blooms thin or open a clear window where a later drop of Alcohol
   lands. Bad: dye over a large part of the dish, a minute with no white, flat opaque discs
   like paint, white gathering into thick opaque ribbons along an edge, the whole plate a
   grey veil inside a few minutes. Judged from the Mac's film (the thread's page), not by
   loading the app.
7. Louche with music (PLAN 48s-8, Kick Bloom 0.3). Good: the plate breathes with the song,
   a push and fold of the cloud through the passages where the kick hits hard, then a
   quieter spell where little moves; each kick still drops a few small specks of colour.
   Bad: a steady churn of bright specks on every beat with no rest between, or a dish that
   has gone dark and empty. Judged from the before/after film on the thread's page.

## 151. Oil threads pinch into beads (PLAN 38w-27)

Asked 2026-11-27. On the Mac (the app's 512² or 768² grid; a 192² plate has no thread narrow
enough to bead, by design).
1. Open **Classic**, press with a hand (Beat Squeeze 0.6, Plate Rock 1.6) so the oil is pushed
   into long thin strands, then let go. Good: within a second or two of letting go a strand
   thinner than the glass gap (about a fifth of a millimetre on screen at 512², a few pixels)
   breaks into a row of round beads, evenly spaced, like a string of pearls; a wide band of oil
   stays a band. Bad: oil that crumbles into speckle while still pressed, every edge of a big
   body going lumpy, or beads that shimmer or jitter cell to cell.
2. Any oil look poured fine (**Oil & Water**, **Clock Glass**): good, small drops and the edges
   of big bodies look as they did.
To put it back: THREAD in `src/gpu/wgsl/fluid/capillary.ts` returns 0 from threadCurve
(`npm run beads` then reads one body, as main did).

## 152. The Magnet's domes in the closeup (PLAN 29a-13)

The domes a magnet stands were black blobs in the macro view. Their sides now mirror the lit
liquid round them as a camera records a dark gloss under water, with the light's glint on
each top.

1. Magnet Garden (or Ferro Paint) with the domes standing, zoom in to 4x-6x on them: each dome
   should read as a raised, glossy black cone: a coloured sheen down its sides, brighter toward
   its foot, and a bright point on its top.
2. Relief / 3D at 0: the old flat drawing, black domes.
3. Bad: domes that read as holes or bowls rather than raised, a sheen that looks painted on, or
   any change to the plate at 1x.

## 153. Caustics: each drop focuses the lamp's light (PLAN 31s-2)

With Projector Focus off its middle, the light is traced through the liquid to the wall instead
of being darkened and brightened in place. The judging films are on the thread's page.

1. Any oil look (Classic, Clock Glass), Projector Focus 0.6: every drop should have a bright
   rim just inside its edge and a dark band at the edge, one smooth line, not beads.
2. Projector Focus 0.8 to 1: the drop's light gathers to a bright core or crosses into a wide
   bright rim; softer the further off focus (the lamp's size). Below 0.5 the drops throw their
   light outward instead.
3. Projector Focus 0.5: nothing changed.
4. Bad: a rim drawn as dots, a seam or square at a drop's edge, flicker as a drop moves, a
   whole look much darker or brighter off focus than before.

To put it back: `causticDz` in `src/gpu/caustic.ts` returns 0 (the display falls back to the
first-order shadowgraph it drew before).

## 154. The ferrofluid on its real onset (PLAN 9t-2, 38k-7)

Filmed on the owner's Mac before and after (2026-11-01); the films are on one page in the
project. `spikes`, `standing`, `ferrodrag`, `ferrohold` and `ferropour` check the physics
in the lab; only the Mac shows whether it reads as ferrofluid.

1. Magnet Garden: the look's own magnet stands the layer up into a field of separate black
   domes, each lit on top, where it used to gather one flat pool.
2. Ferro Paint: domes stand up and light under the walking magnet as it passes.
3. Bad: domes that sit on a grid, flicker, or stand up under a look with no magnet.
4. Not this change (9t-12): a wide pool dragged by the Magnet turns to worms and creeps,
   the same before and after.

## 155. The ferrofluid maze's period from the coil, the looks as thin as before (PLAN 38d-1)

The labyrinth's period now follows Labyrinth (the coil's field) through the magnetic Bond
number. Magnet Garden and Ferro Paint sit at the top of the dial, where the period is 0.042
of the plate (was a fixed 0.045), so their fingers should be as thin as before or a touch
thinner, never the wide blobs of this item's first cut. Judge on both looks, with music:
the maze no wider than on the previous deploy, through quiet passages too (the coil swings
about the setting, 0.75 + the music, and the period follows its 4 s mean). Then drag
Labyrinth down on Ferro Paint: past about 0.6 the stripes should widen fast, and under about
0.47 the pools stay pools. The thin, branched fingers of the photos are still open (38d-1b).

## 156. Foam Light, the Meniscus, and Foam Cells through a band (PLAN 47b-6, 47b-7, 47z-9)

Against the owner's macro soap-foam film (`/mnt/project-files/bubbles-foam-2026-11-28/`, the
project's shared files). Foam Light: black cells, every border two curved glass walls lit
across their width, azure on the flanks and rose where the walls steepen, a clear core
between. Bad: hairlines, a staircase round the cells, a border lit in one flat colour. Then
Foam Cells and Foam Light with a band for a minute: the cells should stay cells (the house
pours and presses are silent on both; the kick and the mids only firm the glass and the
films). Bad: two
cells running into one on the beat, or polygons gone by 20 s as on 2026-11-13. Then the
Meniscus dial on Lava Pop under Dark Field: each drop's rim a soft lens, never a jagged line.
Still open: satellite specks (47b-8) and the defocused second foam (47b-11).

## 157. The ferrofluid's domes under a ring light (PLAN 9e-2)

Each dome's white top light was an overhead light the size of the sky, and on the real
onset it drew whole ridges silver. It is now the reflection of a macro ring light round the
lens: the ridges black, a fine white line along each crest, a point on each peak. The lab
picture is on the thread's page; only the Mac shows it moving.

1. Magnet Garden and Ferro Paint: black glossy ridges with thin bright crest lines and
   points, as Chemical Bouillon's photos, not grey or silver tops.
2. Bad: domes with no light at all (they should still each carry a point), lines that
   flicker or crawl as the domes breathe, or a dark dot in the middle of every peak
   (the lens's reflection is real but should be under a pixel at Macro Zoom 1).

## 158. The back foam a layer down (PLAN 47b-11)

Against the owner's macro soap-foam film (`/mnt/project-files/bubbles-foam-2026-11-28/`, the
project's shared files): through each black cell of the sharp foam, the next foam down as a
softer net of glowing borders, its cells not the front's. Foam Light on the Mac with a band,
before (main) and after: the after should read as two depths, the front's borders crisp and the
back's soft but still a foam (Back Depth 0.6, 45 mm). Then Back Depth up and down on the desk,
and Focus A racked Down to about 45 mm: the back comes sharp as the front goes soft. Bad: the
back the front's cells again (the back lay missed), a back so soft it is a haze, a back
brighter than the front, a seam where the back plate's disc ends.

## 159. Satellite bubbles in the foam (PLAN 47b-8)

Against the owner's macro soap-foam film (`/mnt/project-files/bubbles-foam-2026-11-28/`).
Foam Light with Satellites at its 0.5: small round bubbles sitting in the borders and
gathered at the junctions, ten or more a cell on the screen, each a small lens (a bright disc brightest in a
ring, a dark band, a thin bright rim under Dark Field), riding with the foam as it moves
and shoved ahead of a cell that slides. Bad: specks inside the black cells, specks on the
black past the lit disc, a speck that blinks or jumps, a field of identical dots, or specks
that drift on their own while the foam stands. Then Satellites on Lava Pop in bright field:
a clear middle with a black ring, as a microscope shows a bubble.

## 160. NDI® out in a VJ app (PLAN 13.3)

NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/). In the Mac app with
a Pro key: Show → NDI® Out (Pro), then in Resolume, OBS (with an NDI plugin) or NDI's
free Video Monitor on the same network, pick "<this Mac> (ChromaGlass)". Good: the plate as
the wall shows it, keystone and all, within a frame or two of the projector, its colours
the projector's, the motion smooth at 30 frames a second; the Show menu's line and the
phone remote's NDI row say one receiver. Then switch it off from the phone: the source goes
from the VJ app's list. Bad: a black or frozen source, colours with red and blue swapped,
a picture that stutters while the plate does not, the show itself dropping frames while
NDI is on (`?debug`'s readout), or the app's own window slowing when a second receiver
joins.

## 161. Foam Optics: the foam lit from its own surface (PLAN 47b-12)

Against the owner's macro soap-foam film again (the project's shared files,
`bubbles-foam-2026-11-28/`), which they judged "a cartoon vs. a photograph" next to Foam Light
as it was. Foam Light now draws by Foam Optics: clear domed bubbles over azure light, thin
rose borders with a dark foot, and in each dome a small bright circle, the ring light round
the lens mirrored. On the Mac with a band, then Foam Optics 0 and 1 on the desk, then Foam
Border from 0 to 1.

1. Good: reads as glass and light, not strokes; the borders thin and sharp; the ring
   reflections sit near each dome's top and swim as the bubbles move; Foam Border 1 a wet
   foam with wide glassy borders and round bubbles, 0 a dry one with hairlines.
2. Bad: a broad soft band round each cell (the neon tube, which this removed), lines or
   steps across the domes (the surface's grid showing), reflections that flicker frame to
   frame, or the plate stuttering on the Mac when Foam Optics is up (it adds two jump floods
   and a small multigrid each frame).
3. Still missing, named: the films' moving colour bands (47b-13), the layer below seen
   bent through the cells (47b-14), and the satellite specks drawn on the foam's surface (47b-15).

## 162. Where Light rests (PLAN 52-2, 52-2a)

Light (Settings → Look → Lens, above Lens) at 0 is today's picture. Turned up,
light brighter than the lamp (Glitter, the side lamp on a wall of dye, the thin film's sheen)
should keep its shape and its colour and roll off to white as in a photograph, where at 0 it is
a flat patch with a hard edge; and the further up, the lower the lamp's own white sits (240 of
255 at 0.5, 224 at 1). The same looks filmed at 0, 0.25, 0.5 and 1, with and without highlights:
say where the dial should rest by default. Good: highlights with a centre and a falloff, the
bloom round them wider than round bare lamp, the dyes the same colours as at 0. Bad: a look that
is mostly bare lamp gone grey, dyes washed out or shifted in hue, a seam or a band where the
curve starts, a film stock's whites dull.

## 163. Thin lines, not tubes: one macro lens for both layers (PLAN 47b-16)

After Foam Optics (161), judged "more better": better, and the walls still magenta tubes
where the owner's film has thin azure lines. The striped rose tubes were the foam a layer down
lit for the projector's wide lens; it is now seen by the macro lens, and that lens's cone is
the one it has at 1:1 (half what 47b-12 took). Foam Light's borders are at 0.6. On the Mac
with a band, Foam Light against the take from 161.

1. Good: the front's borders thin pale lines with rose where they meet; the layer below soft
   thin lines through the clear domes, not broad striped bands; nothing flickers frame to frame.
2. Bad: borders gone dark or broken, the layer below vanished, or the domes darker.
3. Still missing, named: the layer below as azure hairlines (47b-17), the films' colour bands
   (47b-13), the layer below bent through the cells (47b-14), satellites as caps (47b-15).

## 164. HDR and P3 on the M5 Max (PLAN 52-3)

Only a screen with headroom can show this; the Air's panel cannot. On the M5 Max, with Light at 1
on a look with highlights (Glitter, Milk Marble, Cyberpunk), `chromaglassDebug().webgpu.screen`
should read `hdr: true, p3: true, now: true`. Good: the highlights glow brighter than the white
of the desks around the plate and keep a centre and a falloff, the lamp's own white is the
screen's white rather than a little under it, and the dyes are the colours they are on the Air.
Bad: the plate dimmer than on the Air, a highlight cut flat at its top (the assumed two stops
more than the screen has at that brightness: try the slider lower), a colour cast, a jump when
a recording starts or stops (the wall finishes SDR while anything copies it), or a projector or
recording that looks different from before. Then record a take there and say whether it looks
like the Air's.

## 165. Azure walls: the ring's outer gel blue (PLAN 47b-18)

The owner chose azure walls on 163's film. Foam Light's borders take their colour from the
ring light's outer gel (the light a steep slope bends into the lens), and that gel is now a
deeper blue (255) instead of rose (330); the cells keep the inner gel's azure. On the Mac with
a band, Foam Light before and after, beside the owner's film.

1. Good: the borders thin pale blue lines, a shade deeper than the cells, no pink tubes; the
   layer below blue too; nothing else in the plate changed.
2. Bad: the borders lost into the cells (one flat blue), or the plate gone violet or grey.
3. Still missing, named: darker cells (GROUND_RADIANCE), the layer below as hairlines (47b-17),
   the films' colour bands and the rose in the nodes they bring (47b-13), 47b-14, 47b-15.

## 166. The lamp's heat in watts and seconds (PLAN 38f-3)

Every look under the lamp now warms by the projector's real kilowatt a square metre and
cools at its Heat Decay's real rate (0.99 is a fan and a minute and a half). Before it, the
heat stopped near a kelvin where the half float rounded it, and never cooled. On the Mac, a
heated thin-gap look with dark dye (Galaxy or Classic) and an upright one, two minutes each
from a fresh lay, before and after.

1. Good: the dark pools grow a little runnier as they warm over the first two minutes and
   then hold; on the upright look warm dye lifts in slow plumes; a look at Heat Decay 0.9
   barely warms at all.
2. Bad: dark dye racing or smearing after a few minutes where it used to sit (the heat
   piling up past what its Heat Decay should hold), speckle or grain in the flow that
   follows the dye (the random rounding showing), or a look that no longer resembles itself.
3. Still missing, named: the heat at the local gap under a press (38f-3b) and the hand's
   Heat cord rounding to the nearest (38f-3c).

## 167. Lava Lamp's wax: blobs that let go and rejoin, lit without stripes (PLAN 59-37b)
The owner picked, from four films down the Oil Tension dial, wax that splits and rejoins over one stiff round
body (2026-12-24), and the look went to 0.18. The stripes across each body are gone and the wax away from the
bulb is brighter. In the Mac app, Lava Lamp for two minutes from a fresh lay, with a song and without.

1. Good: two to five bodies in the picture, columns that neck, a blob that lets go and is taken back within a
   few seconds, smooth edges, each body shaded evenly from the bulb's side to the far side.
2. Bad: one body that only swells and sinks (too stiff), spatter of a dozen specks or more (too soft), bands or
   straight rays across a body, a body near black away from the bulb.
3. Still there, named: torn scraps and toothed tops for a few seconds at a time (59-37h), a ripple on the edge at
   the grid's pitch (59-37g), the frame nearly empty of wax around 10 to 14 s (59-37c).
