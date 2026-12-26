# 59-57k: the kick's press comes down over three frames, not one (2026-12-26, 2:40 AM Pacific)

Ships: 59-57k

Lava Pop's picture jumped for one frame after each kick, about 1.8 times its neighbours, whatever
Closest Viewers was set to (`26-closest-viewers-verdict.md`). The film there pinned it on one cord:
with the kick's press pulled, the change just after a kick fell from 2.82 to 0.45; with the kick's
pours pulled it stayed at 2.47.

The palm's stroke was 0.02 s. A frame at 60 a second is 0.0167 s, so 83% of the push landed in one
frame, and 86 to 89% of the flow it drives. No palm does that. Between a palm and a dish the liquid has to be driven
out sideways, and Stefan's squeeze film says how fast a given force can do it: 1/h² grows in a
straight line in time under a steady force. The plate's own depth law (`stampedDepth`,
`src/lib/sheet.ts`) is that line, with the push standing for force times time, so a push that rises
in a straight line is a palm leaning with one steady force. The line was right. The palm was wrong:
it asked for its whole stroke in a time that one frame could swallow.

The stroke is now 0.05 s: three frames of a third each, still all the way down well before an eye
could call it late, and at the edge of what `npm run musiccords` already allows a beat's press
(0.05 s). A rounded start and stop was considered and dropped: over three frames it would put half
the stroke in the middle one.

Measured by the new `npm run kickpalm`, which steps every gated palm in the built-in looks frame by
frame (11 palms on 11 looks, among them Lava Pop, the clap's palms and Saffron Lace's):

| | before | after |
|---|---|---|
| most of the push in one frame | 83% | 33% |
| most of the flow in one frame | 86 to 89% | 39 to 46% |
| down after the drum | 33 ms | 50 ms |

On the lab's plate, one kick's press alone changed the picture by 0.0037 then 0.0007 of full scale
on the two steps it landed in; it now changes it by 0.0015 on each of three. The total is the same
and the largest step is 2.5 times smaller.

A look saved before this keeps its own cords, so a copy of Lava Pop would have gone on jumping. Saved
looks are now version 7: a press still at exactly the old stroke opens at the new one, everything
else about it as saved, and a stroke somebody set stays. Set lists and shared look files go the
same way.

Not yet seen on film. From the film above and the shares here the jump should fall from about 1.8
times its neighbours to about 1.35; the film to check that is `docs/plan/needs/59-57k-kick-film.md`.

## Found

- **59-57q** (S, open). The palms that follow a level (55 cords, 36 of them on the bass) are outside
  this fix. The bass level itself leaps on a kick: `npm run beatstroke` reads 99% of that press's way
  down in two frames, and holds it to at least 90%, a speed chosen on purpose in 57-16. So the same
  one-frame jump may be there in looks pressed by the bass. It has not been filmed. If it shows, the
  bar in `beatstroke` and this fix pull opposite ways, and which gives is the owner's to say.

## Notes

- **53-12d-4h** is not covered by this. That stutter is frames held up to about 150 ms just after the
  first step of a cold opening; this changes how a kick's push is shared between frames, not how long
  a frame takes. By reading, not measured.
- **57-19**: Lava Pop's (id `classic`) press cord is one of the things that moves it between beats. Its GPU baseline
  should be read on a build with this in it.
- **59-57b** and the disc and tear (59-57l, 59-57m) are untouched: they are in the other press on a
  kick, Beat Squeeze's glass, which already eased.
