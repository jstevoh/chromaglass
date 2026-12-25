# 47g-6, 52-13g: red owed checks for the drop that sits under its critical share, and for foam cells as clipped spheres

Ships: none

Two checks, each red on main by owed lines that print their pass mark, so the builds can be
briefed (the 50r pattern). Neither builds anything: `src/` is untouched, so there is no phone
half to ship.

**Bursting, its first half (47g-6): `npm run marangoniburst -- --owed=threshold`** (new,
`scripts/marangoniburst.mjs`, a lab part of its own, lab49; 5 min 22 s on SwiftShader here).
Keiser, Bense, Colinet, Bico and Reyssat (PRL 118, 074504, 2017) put a drop of water and
isopropyl alcohol on sunflower oil. Under a critical share of alcohol (0.35 ± 0.02 by mass) the
drop sits on the oil as a lens and nothing happens; over it the drop spreads and sheds droplets.
The share is where the spreading coefficient S = γ(oil, air) − γ(mixture, air) − γ(mixture, oil)
turns positive. Main has no such coefficient: the alcohol's Marangoni drive asks only how much
alcohol there is, never what the drop lies on. Measured on the Thin Gap plate at 128², Alcohol
Bursts 1, a 5.9 mm drop (half-colour radius):

| drop | lies on | at 2 s | at 5 s |
|---|---|---|---|
| strong (two full takes) | oil | 33.2 mm, × 5.67 | 40.2 mm |
| weak (0.1 take) | water, no oil laid | 19.9 mm, × 3.40 | |
| weak (0.1 take) | oil | 19.9 mm, × 3.40 | 24.6 mm, × 4.20 |
| strong, Alcohol Bursts 0 | oil | 5.9 mm | 5.9 mm |

The weak drop reads the same to the tenth of a millimetre on oil and on water, and its ethanol
goes with its colour (the radius holding half of it: 4.7 to 19.9 to 24.6 mm). The owed line asks
that on the oil the half-colour radius and the half-alcohol radius both stay within 15% of laid
at 2 and 5 s, as one body, with the colour kept (within 5%) and the oil still standing beside
the drop (0.9 or more on a ring 12 mm out). Five lines are held round it so the build cannot be
a switch: C1 the body counter's known answer (a disc: 1 body; twelve round it: 13); C2 Alcohol
Bursts 0 (the drop does not move, colour 240.0 kept, oil beside it 1.00 throughout); C3 the
strong drop on the oiled plate spreads by 3 times or more (main 5.67) and its alcohol goes with
it; C4 the weak drop on water spreads by 2.2 times or more (main 3.40); C5 the weak drop spreads
as far with a patch of oil 90 mm away and none at the drop. A build that switches weak alcohol
off everywhere fails C4, one that stills it whenever the plate has oil fails C5, one that stills
every drop on oil fails C3, and one that halves the drive fails all three. The line prints as
owed only while the weak drop goes as far on the oil as on water (within 5%); a drop that goes
less far without sitting is a threshold built and missing, and fails.

The check's one skeptic pass found six ways the first draft of this line could be passed or
mis-read (a gate on "any oil on the plate", a half-built threshold still printing as owed, the
colour not asked to be kept, only the dye read, bars at 1.3 times where main reads 3.4 and
5.7, and the oil read only as laid); each is closed above, in the PR that adds the check.

**Foam cells as clipped spheres (52-13g): `npm run raycontract -- --owed=wall,cells,borders`**
(lines 9 to 13b, new, in `scripts/raycontractCells.mjs` beside the check; no existing line or bar
changed). Bubbles pressed together reach the tracer as whole spheres that pass through one
another: the control (line 9) reads 5 crossing spheres for the pressed pairs and, for a raft of
seven, twelve crossing pairs and six threes. Owed `cells`: each pressed sphere carries one plane
per neighbour it crosses, through the circle where the two meet (off = (d² + R_i² − R_j²) / 2d
along the line of centres, in three dimensions), one wall seen from both sides, a film on it;
the raft's middle carries six and each outer one three; and the live path (`raysFrame`) sends
the same. Owed `borders`: the raft has six Plateau borders, each on the line its three walls
share. The raft alone has equal bubbles, where the radical plane is also the half-way plane
and a border is also the mean of three centres, so an unequal three (3, 1.6 and 1.2 mm, with
a 1.2 mm bubble wholly inside a 4 mm one beside them) holds
the difference: line 11b asks the offsets to the hundredth of a millimetre and no wall for the
enclosed bubble, line 13 that each border's point lies inside all three of its cells. Lines 12b
and 13b move the raft's bytes by 0.6 mm and ask the planes and borders read back to move with
them, so they are carried in the bytes and not worked out by whoever reads them.

With `cells` and `borders` taken out of `--owed`, lines 10, 11, 11b, 12 (live), 12b, 13 and 13b
fail: 7 of 22; as owed, all 15 held lines are ok. The lines were run against five stand-in
builds in a scratch copy: one that sends walls and borders in the bytes passes every line; one
whose reader derives them fails 12b, 13 and 13b; walls half way fail 10, 11b, 12, 12b, 13 and
13b (offsets off by 1.31 mm); a border point far above the dish fails 12b, 13 and 13b; walls on
the enclosed bubble fail 11b (8 planes for the 6 asked), 12b, 13 and 13b. 52-13n's page half
(which adds `decodeRayFields`) merged first, so the run line reads `--owed=wall,cells,borders`;
against its reader the owed lines read 0 planes of the raft's 24 and 0 borders of its 6, and
the controls hold.

## Found
- **47g-6b** (M, open, V3): the droplets. Keiser's drop sheds droplets of 50 µm to 2.5 mm from its
  rim; at 128² a cell is 1.56 mm, so most are under a cell and the plate cannot hold them as dye
  bodies. They need a carrier under the cell (as the ouzo cloud has) fed by the rim's speed, and a
  line that reads it. A body-count line was written and dropped: it could only count what the
  grid resolves.
- **47g-6c** (M, open, V3): the radius the drop reaches and its receding. The paper's spreading
  stops at R_max = 0.28 R* (evaporation against the Marangoni flow, R_max ∝ volume^¼) and the drop
  then draws back. The plate's drop has no volume of its own, and main's strong drop is still
  growing at 10 s (45.7 mm). A radius line was written and dropped: 41.8 mm against a law that
  gives about 39 mm for one guessed volume is not a reading. Needs the drop's volume carried
  first.
- **47g-6d** (S, open): the critical share for ethanol. The app's alcohol is ethanol
  (`lib/alcohol.ts`); the paper's 0.35 is isopropyl on sunflower oil. The check keeps clear of it
  (0.1 against two full takes); the build needs the mixture–oil tension for ethanol and water to
  place the threshold honestly, and says its source.
- **47g-6e** (S, open): the drop in the check is a full-depth hole in the oil (oil's share 0.00
  at its middle, 1.00 round it), where the paper's is a lens on a deep oil bath (no bursting under
  about 0.5 mm of oil; Pool Depth tops out at 1 mm). And Alcohol Bursts lives only on the Thin Gap
  plate, which is closed (47g-8), though the paper's dish is open. Decide where bursting lives
  with 47g-8.
- **47g-6f** (M, open, V3): on main a spreading drop does not ride over the oil, it clears it.
  The oil's share on a ring 12 mm from the drop goes 1.00 to 0.00 by 2 s for the strong drop and
  for the weak one, out to 40 mm by 5 s, and piles up past 1 further out (2.84 at one point at
  5 s). Keiser's drop spreads as a film on top of a deep bath. The owed line asks that the oil
  stands beside a drop that sits; what a drop that spreads does to the oil under it needs the
  drop and the oil in the same column, which is 47g-6e's question.
- **52-13g-2** (M, open, V3, Mac): the tracer's half. `RayFields.swift` reads each sphere's planes
  and the borders, `trace.msl` stops a sphere at its planes and draws the film on each, and
  `npm run raytrace` gets a line that the lens of space two pressed bubbles share is drawn once.
  Needs file `docs/plan/needs/52-13g-foam-cells-mac.md`.
- **52-13g-3** (S, open): the plane is a shortcut the plan itself chose. A real wall between
  unequal bubbles is a cap of radius R_i·R_j / (R_j − R_i) bowed into the larger (Plateau, from
  the two pressures), flat only between equals; and three films meet at 120°, which three radical
  planes of unequal spheres do not. Replace the plane by the cap once the cells draw.
- **52-13g-4** (S, open): what the lines do not hold: the film's thickness beyond a soap film's
  range (4 nm to 5 µm) and the border's radius beyond "above nothing and under its cells'". Both
  follow from the foam's liquid (the border's radius from its liquid fraction); hold them when a
  liquid fraction reaches the body.

## Notes
- **47g-6**: its first known answer is `npm run marangoniburst`'s `threshold` line; the build is a
  spreading coefficient where the alcohol's drive meets oil (γ(oil, air) about 32 mN/m, the
  mixture's tension from `lib/alcohol.ts`, a mixture–oil tension), not a switch on weak alcohol.
  Antigravity hand brief written after this PR merges.
- **52-13g**: its page half's known answer is `npm run raycontract`'s lines 10 to 13b (`cells`,
  `borders`); the encoder is handed nothing new, the planes follow from the spheres it already
  writes, but they are written into the body (lines 12b and 13b), not derived by the reader. Any change to the body's layout is read by `RayFields.swift` (52-13g-2), so the page
  half lands as a tail the Mac's reader can skip, as 52-13n's oil does.
- **50r**: lab45 holds 15.8 of the 18 minutes a part may add to, and lab48 is taken by an open
  PR, so `marangoniburst` opens lab49.
- **50r**: main's own manifest check went red while this PR waited (`npm run checks`: lab48 at 18.4 of
  its 18 minutes, once the bubble's level check of 3 minutes and the raft and heat-hole checks had
  each merged green beside the other). The level check moves to lab49 here (lab48 15.4, lab49 11.9);
  its command, bar and input are untouched.
