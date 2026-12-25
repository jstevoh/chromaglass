# 59-57: Closest Viewers, so a whole-picture press is no bigger in a near eye than it was in a far one

Ships: 59-57

The owner asked (2026-12-24) whether a full-screen movement, a big plate press say, is more jarring the larger
the projector's picture is, and whether the show should adjust for the size of the wall. The size of the wall is
not the thing: it is the angle the picture fills in the eye of whoever sits nearest. A picture fills about 28°
from two picture-widths back, 53° from one and 90° from half a width, and it is the wide field, where the
periphery reads the motion as the viewer's own, that turns a coherent whole-picture movement into a lurch (a
driving simulator's sickness and presence rise with its field of view; judged speed and arousal rise with screen
size). A press is a brief expansion of the whole picture; Frame Sway and a turning dish are slow whole-field
motion. The local flow of pools in the liquid is none of these.

So the room has a setting, **Closest Viewers**, in three steps: Far (two widths or more, the default), Middle
(one width) and Close (half a width). `closestViewers` 0, 1, 2 in the Master section, on the remote, on the
phone's look controls, MIDI-learnable, a rig key: a look change, Evolve and the sound never move it. Far changes
nothing: the frame loop is handed the same press object and the same sway, to the bit.

The rule is similarity, not a dial of taste. The show was tuned from about two picture-widths back. At a seat
s times as far (1/2, 1/4), every length on the wall is 1/s as large in the eye, so the movements that carry the
whole picture are scaled by s and the nearest viewer sees the angular extent and angular speed a viewer two
widths back sees today (`src/lib/viewers.ts`):

- **The beat's whole-glass press** (Press the Whole Glass, and Frame Sway's): its three discs, 64, 44 and 24
  cells, become 32, 22, 12 and 16, 11, 6. Depth and timing are left as they are. Under a pressed disc the liquid
  leaves at u(R) = R·ḣ/2h, so the same press on a disc s as wide moves the liquid s as fast over s the distance:
  the same picture in the eye, smaller on the wall. This is still the squeeze film under a real press, a smaller
  one; nothing is painted over the result.
- **A rhythm-sheet dent** wider than that reach (64 cells × s) keeps its width and is pressed (reach/r)² as deep.
  Middle changes none; Close presses the widest sheet's dent 0.35 as deep. The default sheet's dent, 16 cells, is
  never changed.
- **Frame Sway** moves the frame s as far; **the dish's motor and Auto Spin** turn s as fast (tempo lock shows
  the angle it turned to at that rate).

`npm run viewers`, 30 lines, a new lab part (`lab48`). Far is today's show (the same object, the same sway, the
key is a rig key no look or sound reaches); the rule's shares, radii and readouts; the frame loop's call sites,
receiver by receiver, and Auto Spin run for a minute at each step; and in the lab, forty pools on a 192 plate,
the whole glass kicked once through the clock glass the app presses on a thin gap (`lib/glassPress.ts`: down over
nine steps, back over twenty) against the same plate left alone:

| | Far | Middle | Close |
| --- | --- | --- | --- |
| picture changed with the glass down, default Squeeze | 0.379 | 0.137 | 0.041 |
| left with the glass back up | 0.023 | 0.010 | 0.004 |
| picture changed with the glass down, full Squeeze | 0.673 | 0.249 | 0.076 |
| left with the glass back up | 0.042 | 0.015 | 0.006 |
| the gap the glass closed, full Squeeze (as deep at every step) | 81.5 | 20.4 (0.250) | 5.19 (0.064) |
| a ring three-eighths out in the press moves (cells, from) | 6.59 from 36 | 3.29 from 18 | 1.67 from 9 |

The ring is the proof of the rule: it moves 0.500 and 0.253 of Far's distance from a half and a quarter of the
radius, the same share of its own radius each time, so the same angle at the nearest seat. The picture's change
falls as about s to the 1.5, not s squared: the film pushed out of a small press still crosses the pools round it.

The check's one review found its first lab part pressed the discs through the shader's stamp (`lab.squish`),
which is the kick as it was before 38w-28 and is the old plate's now; the numbers above are the glass's (the
stamp read 0.481, 0.177, 0.053 and a ring of 11.71 cells). It also found source lines that could not fail (a
receiver reading the bare dial, Auto Spin's lock shown the wrong angle); those lines now count each receiver in
comment-stripped source and run the real `AutoSpin`, with a lock shown the dish's own angle as the control that
must be wrong (it turns at 0.999 of full speed at Middle, where 0.500 is asked).

## Found
- **59-57** (M, done): Closest Viewers, a room setting in three steps, scales the beat's whole-glass press, a wide
  rhythm-sheet dent, Frame Sway and the dish's motors by the nearest seat's distance over two picture-widths.
  Far is today's show. `npm run viewers`.
- **59-57a** (S, open): the three steps filmed on the MacBook Pro for the owner (Lava Pop and Bass Drop on a loud
  kick, Far, Middle and Close side by side on one page), and judged at the 12-30 rehearsal from the nearest seat.
  The rule is geometry: nobody has yet sat at half a width and said that Close is right, too little or too much.
  Need `docs/plan/needs/59-57a-closest-viewers-film.md`.
- **59-57b** (S, open, the owner's call): a hand's own Press and flick on the dish are not softened: the player
  sees what the hand does and chose it. If a hand-pressed whole glass jars a near audience too, the Press tool's
  largest size takes the same rule.
- **59-57c** (S, open): Plate Rock (`kickRock`) and Bass Press are not softened. Plate Rock tilts the liquid, it
  does not move the frame, and the slosh it makes is whole-picture flow; measure its change of picture per kick as
  `viewers` does the press and scale it if it reads like the press's.
- **59-57d** (S, open): the step could be read from the room instead of set by hand: the projector's picture width
  and the nearest seat's distance, typed once on show day, give the share directly (any value, not three steps).

- **59-57e** (S, open): moving Closest Viewers while Auto Spin is locked to the tempo makes the dish hunt for a
  few seconds (0.27 to 1.52 of the speed asked, in the review's model of the lock) until the lock settles or re-anchors,
  because the angle it is shown changes scale under it. Nobody moves the room's setting mid-song, but a MIDI
  fader can: release the lock (`auto.release()`) on the frame the share changes.
- **59-57f** (S, open): `npm run framesway`'s three source patterns follow the call (`roomSway(currentSettings)`
  where the bare dial was). `npm run rides` kicks through the stamp as `viewers` first did; it is the old plate's
  kick it measures, so either say so in its lines or move it to the glass.

## Notes
- **59-57**: the brief for this piece asked for presses "shallower and smaller". The whole-glass press is made
  smaller only: shallower as well would shrink it twice, and the ring line shows the footprint alone already gives
  the far seat's angle. Only the one-radius sheet dent, whose width is the sheet's own stiffness and cannot be
  scaled, is made shallower.
